import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from 'jsr:@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface MatchResult {
  worker_id: string;
  worker_name: string;
  match_score: number;
  skills_matched: string[];
  trust_score: number;
  location: string;
  availability: boolean;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    const { jobId } = await req.json();

    if (!jobId) {
      throw new Error('Job ID is required');
    }

    console.log(`Calculating matches for job: ${jobId}`);

    // Fetch job details
    const { data: job, error: jobError } = await supabase
      .from('jobs')
      .select('*')
      .eq('id', jobId)
      .single();

    if (jobError || !job) {
      throw new Error('Job not found');
    }

    // Fetch all available workers with their profiles and trust scores
    const { data: workers, error: workersError } = await supabase
      .from('worker_profiles')
      .select(`
        user_id,
        skills,
        availability,
        experience_years,
        profiles:user_id (
          full_name,
          location
        )
      `);

    if (workersError) {
      throw new Error('Failed to fetch workers');
    }

    // Fetch trust scores for all workers
    const workerIds = workers?.map(w => w.user_id) || [];
    const { data: trustScores } = await supabase
      .from('trust_scores')
      .select('worker_id, trust_score')
      .in('worker_id', workerIds);

    const trustScoreMap = new Map(
      trustScores?.map(ts => [ts.worker_id, ts.trust_score]) || []
    );

    // Calculate match scores
    const matches: MatchResult[] = [];
    const minTrustThreshold = 50; // Configurable threshold

    for (const worker of workers || []) {
      const profile = Array.isArray(worker.profiles) ? worker.profiles[0] : worker.profiles;
      const trustScore = trustScoreMap.get(worker.user_id) || 0;

      // Skip if trust score below threshold
      if (trustScore < minTrustThreshold) {
        continue;
      }

      // Skip if not available
      if (!worker.availability) {
        continue;
      }

      // Calculate skill match
      const jobSkills = (job.skills_required || []).map((s: string) => s.toLowerCase());
      const workerSkills = (worker.skills || []).map((s: string) => s.toLowerCase());
      const matchedSkills = jobSkills.filter((js: string) =>
        workerSkills.some(ws => ws.includes(js) || js.includes(ws))
      );

      const skillMatchScore = jobSkills.length > 0
        ? (matchedSkills.length / jobSkills.length) * 100
        : 0;

      // Location proximity (simple string matching)
      const jobLocation = (job.location || '').toLowerCase();
      const workerLocation = (profile?.location || '').toLowerCase();
      const locationMatchScore = jobLocation && workerLocation && workerLocation.includes(jobLocation)
        ? 20
        : 0;

      // Experience bonus
      const experienceBonus = Math.min((worker.experience_years || 0) * 2, 10);

      // Calculate final match score
      // Formula: (Skill Match * 0.5) + (Trust Score * 0.3) + (Location Match * 0.1) + (Experience * 0.1)
      const matchScore = Math.min(
        (skillMatchScore * 0.5) +
        (trustScore * 0.3) +
        (locationMatchScore * 0.1) +
        (experienceBonus * 0.1),
        100
      );

      // Only include if match score is above 30%
      if (matchScore >= 30) {
        matches.push({
          worker_id: worker.user_id,
          worker_name: profile?.full_name || 'Unknown',
          match_score: Math.round(matchScore * 10) / 10,
          skills_matched: matchedSkills,
          trust_score: trustScore,
          location: profile?.location || 'Unknown',
          availability: worker.availability,
        });
      }
    }

    // Sort by match score descending
    matches.sort((a, b) => b.match_score - a.match_score);

    // Store match results in database
    const matchInserts = matches.slice(0, 10).map(match => ({
      job_id: jobId,
      worker_id: match.worker_id,
      match_score: match.match_score,
      status: 'suggested',
    }));

    if (matchInserts.length > 0) {
      // Delete existing matches for this job
      await supabase.from('job_matches').delete().eq('job_id', jobId);

      // Insert new matches
      const { error: insertError } = await supabase
        .from('job_matches')
        .insert(matchInserts);

      if (insertError) {
        console.error('Error inserting matches:', insertError);
      }
    }

    console.log(`Found ${matches.length} matches for job ${jobId}`);

    return new Response(
      JSON.stringify({
        success: true,
        jobId,
        matchCount: matches.length,
        matches: matches.slice(0, 10), // Return top 10
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  } catch (error) {
    console.error('Error in calculate-matching:', error);
    return new Response(
      JSON.stringify({ error: error.message }),
      {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }
});
