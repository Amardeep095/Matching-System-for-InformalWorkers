import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { LogOut, PlusCircle, Briefcase, Users, Search, Star } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useToast } from "@/hooks/use-toast";
import JobPostingForm from "./JobPostingForm";
import WorkerSearchFilters from "./WorkerSearchFilters";
import RatingSubmissionForm from "./RatingSubmissionForm";

const EmployerDashboard = () => {
  const [profile, setProfile] = useState<any>(null);
  const [employerProfile, setEmployerProfile] = useState<any>(null);
  const [jobs, setJobs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();
  const { toast } = useToast();

  useEffect(() => {
    loadProfile();
    loadJobs();
  }, []);

  const loadProfile = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data: profileData } = await supabase
        .from("profiles")
        .select("*")
        .eq("user_id", user.id)
        .single();

      const { data: employerData } = await supabase
        .from("employer_profiles")
        .select("*")
        .eq("user_id", user.id)
        .single();

      setProfile(profileData);
      setEmployerProfile(employerData);
    } catch (error) {
      console.error("Error loading profile:", error);
    } finally {
      setLoading(false);
    }
  };

  const loadJobs = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data: jobsData } = await supabase
        .from("jobs")
        .select("*")
        .eq("employer_id", user.id)
        .order("created_at", { ascending: false });

      setJobs(jobsData || []);
    } catch (error) {
      console.error("Error loading jobs:", error);
    }
  };

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    toast({ title: "Signed out successfully" });
    navigate("/");
  };

  const handleFindMatches = async (jobId: string) => {
    try {
      const { data, error } = await supabase.functions.invoke('calculate-matching', {
        body: { jobId }
      });
      if (error) throw error;
      toast({ title: `Found ${data.matchCount} matches!` });
      loadJobs();
    } catch (error) {
      console.error("Error finding matches:", error);
      toast({ title: "Failed to find matches", variant: "destructive" });
    }
  };

  if (loading) {
    return <div className="p-8">Loading...</div>;
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-background via-muted/20 to-background">
      <header className="border-b bg-card/50 backdrop-blur-sm sticky top-0 z-10">
        <div className="container mx-auto px-4 py-4 flex justify-between items-center">
          <div>
            <h1 className="text-2xl font-bold">FairWork Platform</h1>
            <p className="text-sm text-muted-foreground">Employer Dashboard</p>
          </div>
          <Button variant="ghost" onClick={handleSignOut}>
            <LogOut className="mr-2 h-4 w-4" />
            Sign Out
          </Button>
        </div>
      </header>

      <main className="container mx-auto px-4 py-8 space-y-6">
        <Tabs defaultValue="overview" className="space-y-6">
          <TabsList className="grid w-full grid-cols-4">
            <TabsTrigger value="overview">Overview</TabsTrigger>
            <TabsTrigger value="jobs">My Jobs</TabsTrigger>
            <TabsTrigger value="workers">Find Workers</TabsTrigger>
            <TabsTrigger value="rate">Rate Workers</TabsTrigger>
          </TabsList>

          <TabsContent value="overview" className="space-y-6">
            <div className="grid gap-6 md:grid-cols-3">
              <Card className="md:col-span-1">
                <CardHeader>
                  <CardTitle>Company Profile</CardTitle>
                  <CardDescription>Your employer profile</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div>
                    <h3 className="font-semibold text-lg">{employerProfile?.company_name}</h3>
                    <p className="text-sm text-muted-foreground">{profile?.email}</p>
                    <p className="text-sm text-muted-foreground mt-1">{profile?.location || "No location set"}</p>
                  </div>
                  {employerProfile?.industry && (
                    <div>
                      <p className="text-sm font-medium">Industry</p>
                      <p className="text-sm text-muted-foreground">{employerProfile.industry}</p>
                    </div>
                  )}
                  <div className="pt-4">
                    <Button variant="outline" className="w-full">Edit Profile</Button>
                  </div>
                </CardContent>
              </Card>

              <div className="md:col-span-2 space-y-6">
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <PlusCircle className="h-5 w-5" />
                      Quick Actions
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2">
                    <JobPostingForm onJobCreated={loadJobs} />
                    <RatingSubmissionForm />
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <div className="flex items-center justify-between">
                      <div>
                        <CardTitle className="flex items-center gap-2">
                          <Briefcase className="h-5 w-5" />
                          Your Posted Jobs
                        </CardTitle>
                        <CardDescription>{jobs.length} job(s) posted</CardDescription>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent>
                    {jobs.length === 0 ? (
                      <p className="text-muted-foreground text-center py-8">
                        No jobs posted yet. Create your first job listing!
                      </p>
                    ) : (
                      <div className="space-y-4">
                        {jobs.slice(0, 3).map((job) => (
                          <div key={job.id} className="border rounded-lg p-4 space-y-2">
                            <div className="flex justify-between items-start">
                              <div>
                                <h4 className="font-semibold">{job.title}</h4>
                                <p className="text-sm text-muted-foreground">{job.location}</p>
                              </div>
                              <span className={`px-2 py-1 rounded text-xs ${
                                job.status === 'open' ? 'bg-success/20 text-success' :
                                job.status === 'closed' ? 'bg-muted text-muted-foreground' :
                                'bg-primary/20 text-primary'
                              }`}>
                                {job.status}
                              </span>
                            </div>
                            <p className="text-sm line-clamp-2">{job.description}</p>
                            {job.budget && (
                              <p className="text-sm font-medium">Budget: ${job.budget}</p>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </CardContent>
                </Card>
              </div>
            </div>
          </TabsContent>

          <TabsContent value="jobs" className="space-y-6">
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle>All Jobs</CardTitle>
                    <CardDescription>Manage your job postings</CardDescription>
                  </div>
                  <JobPostingForm onJobCreated={loadJobs} />
                </div>
              </CardHeader>
              <CardContent>
                {jobs.length === 0 ? (
                  <p className="text-muted-foreground text-center py-8">
                    No jobs posted yet.
                  </p>
                ) : (
                  <div className="space-y-4">
                    {jobs.map((job) => (
                      <div key={job.id} className="border rounded-lg p-4 space-y-2">
                        <div className="flex justify-between items-start">
                          <div className="flex-1">
                            <h4 className="font-semibold">{job.title}</h4>
                            <p className="text-sm text-muted-foreground">{job.location}</p>
                          </div>
                          <span className={`px-2 py-1 rounded text-xs ${
                            job.status === 'open' ? 'bg-success/20 text-success' :
                            job.status === 'closed' ? 'bg-muted text-muted-foreground' :
                            'bg-primary/20 text-primary'
                          }`}>
                            {job.status}
                          </span>
                        </div>
                        <p className="text-sm">{job.description}</p>
                        {job.budget && (
                          <p className="text-sm font-medium">Budget: ${job.budget}</p>
                        )}
                        {job.status === 'open' && (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleFindMatches(job.id)}
                          >
                            Find Matches
                          </Button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="workers">
            <WorkerSearchFilters />
          </TabsContent>

          <TabsContent value="rate">
            <Card>
              <CardHeader>
                <CardTitle>Rate Workers</CardTitle>
                <CardDescription>Submit ratings for workers you've hired</CardDescription>
              </CardHeader>
              <CardContent>
                <RatingSubmissionForm />
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </main>
    </div>
  );
};

export default EmployerDashboard;