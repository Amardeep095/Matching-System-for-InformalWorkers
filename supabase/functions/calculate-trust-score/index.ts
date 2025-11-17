import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from 'jsr:@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    const { workerId } = await req.json();

    if (!workerId) {
      throw new Error('Worker ID is required');
    }

    console.log(`Calculating trust score for worker: ${workerId}`);

    // Fetch all ratings for this worker
    const { data: ratings, error: ratingsError } = await supabase
      .from('ratings')
      .select('peer_rating, client_feedback, communication_score')
      .eq('worker_id', workerId);

    if (ratingsError) {
      throw new Error('Failed to fetch ratings');
    }

    // Calculate averages
    const ratingsCount = ratings?.length || 0;
    let avgPeerRating = 0;
    let avgClientFeedback = 0;
    let avgCommunicationScore = 0;

    if (ratingsCount > 0) {
      avgPeerRating = ratings.reduce((sum, r) => sum + (r.peer_rating || 0), 0) / ratingsCount;
      avgClientFeedback = ratings.reduce((sum, r) => sum + (r.client_feedback || 0), 0) / ratingsCount;
      avgCommunicationScore = ratings.reduce((sum, r) => sum + (r.communication_score || 0), 0) / ratingsCount;
    } else {
      // Default values for new workers
      avgPeerRating = 3;
      avgClientFeedback = 3;
      avgCommunicationScore = 3;
    }

    // Fetch job completion data
    const { data: completions, error: completionsError } = await supabase
      .from('job_completions')
      .select('id')
      .eq('worker_id', workerId);

    const { data: matches, error: matchesError } = await supabase
      .from('job_matches')
      .select('id')
      .eq('worker_id', workerId)
      .in('status', ['accepted', 'completed']);

    const completedJobs = completions?.length || 0;
    const totalJobs = matches?.length || 0;
    const jobCompletionRate = totalJobs > 0 ? (completedJobs / totalJobs) * 100 : 50;

    // Calculate trust score using weighted formula
    // TrustScore = (PeerRating * 0.25) + (JobCompletionRate * 0.30) + (ClientFeedback * 0.25) + (CommunicationScore * 0.20)
    // Normalize ratings from 1-5 scale to 0-100 scale
    const normalizedPeerRating = ((avgPeerRating - 1) / 4) * 100;
    const normalizedClientFeedback = ((avgClientFeedback - 1) / 4) * 100;
    const normalizedCommunicationScore = ((avgCommunicationScore - 1) / 4) * 100;

    const trustScore = Math.min(
      (normalizedPeerRating * 0.25) +
      (jobCompletionRate * 0.30) +
      (normalizedClientFeedback * 0.25) +
      (normalizedCommunicationScore * 0.20),
      100
    );

    // Insert new trust score record
    const { error: insertError } = await supabase
      .from('trust_scores')
      .insert({
        worker_id: workerId,
        trust_score: Math.round(trustScore * 10) / 10,
        peer_rating: avgPeerRating,
        client_feedback: avgClientFeedback,
        communication_score: avgCommunicationScore,
        job_completion_rate: jobCompletionRate,
      });

    if (insertError) {
      console.error('Error inserting trust score:', insertError);
      throw insertError;
    }

    console.log(`Trust score calculated: ${trustScore} for worker ${workerId}`);

    return new Response(
      JSON.stringify({
        success: true,
        workerId,
        trustScore: Math.round(trustScore * 10) / 10,
        components: {
          peerRating: avgPeerRating,
          clientFeedback: avgClientFeedback,
          communicationScore: avgCommunicationScore,
          jobCompletionRate,
        },
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  } catch (error) {
    console.error('Error in calculate-trust-score:', error);
    return new Response(
      JSON.stringify({ error: error.message }),
      {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }
});
