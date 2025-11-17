import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { LogOut, TrendingUp, Briefcase, Star } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useToast } from "@/hooks/use-toast";
import TrustScoreChart from "./TrustScoreChart";
import JobMatchList from "./JobMatchList";

const WorkerDashboard = () => {
  const [profile, setProfile] = useState<any>(null);
  const [workerProfile, setWorkerProfile] = useState<any>(null);
  const [trustScore, setTrustScore] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();
  const { toast } = useToast();

  useEffect(() => {
    loadProfile();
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

      const { data: workerData } = await supabase
        .from("worker_profiles")
        .select("*")
        .eq("user_id", user.id)
        .single();

      const { data: trustData } = await supabase
        .from("trust_scores")
        .select("*")
        .eq("worker_id", user.id)
        .order("created_at", { ascending: false })
        .limit(1)
        .single();

      setProfile(profileData);
      setWorkerProfile(workerData);
      setTrustScore(trustData?.trust_score || 75.0);
    } catch (error) {
      console.error("Error loading profile:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    toast({ title: "Signed out successfully" });
    navigate("/");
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
            <p className="text-sm text-muted-foreground">Worker Dashboard</p>
          </div>
          <Button variant="ghost" onClick={handleSignOut}>
            <LogOut className="mr-2 h-4 w-4" />
            Sign Out
          </Button>
        </div>
      </header>

      <main className="container mx-auto px-4 py-8 space-y-6">
        <div className="grid gap-6 md:grid-cols-3">
          <Card className="md:col-span-1">
            <CardHeader>
              <CardTitle>Profile</CardTitle>
              <CardDescription>Your worker profile</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <h3 className="font-semibold text-lg">{profile?.full_name}</h3>
                <p className="text-sm text-muted-foreground">{profile?.email}</p>
                <p className="text-sm text-muted-foreground mt-1">{profile?.location || "No location set"}</p>
              </div>
              <div>
                <p className="text-sm font-medium mb-2">Skills</p>
                <div className="flex flex-wrap gap-2">
                  {workerProfile?.skills && workerProfile.skills.length > 0 ? (
                    workerProfile.skills.map((skill: string, idx: number) => (
                      <Badge key={idx} variant="secondary">{skill}</Badge>
                    ))
                  ) : (
                    <p className="text-sm text-muted-foreground">No skills added yet</p>
                  )}
                </div>
              </div>
              <div className="pt-4">
                <Button variant="outline" className="w-full">Edit Profile</Button>
              </div>
            </CardContent>
          </Card>

          <Card className="md:col-span-2">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <TrendingUp className="h-5 w-5 text-secondary" />
                Trust Score
              </CardTitle>
              <CardDescription>Your reputation score based on performance</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex items-center justify-center mb-6">
                <div className="relative">
                  <div className="w-32 h-32 rounded-full bg-gradient-hero flex items-center justify-center shadow-glow">
                    <div className="text-4xl font-bold text-white">{trustScore?.toFixed(1)}</div>
                  </div>
                  <Star className="absolute -top-2 -right-2 h-8 w-8 text-accent fill-accent" />
                </div>
              </div>
              <TrustScoreChart />
              <div className="mt-4 p-4 bg-muted/50 rounded-lg">
                <p className="text-sm text-muted-foreground">
                  <strong>How it's calculated:</strong> Your trust score combines peer ratings (25%), 
                  job completion rate (30%), client feedback (25%), and communication score (20%).
                </p>
              </div>
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Briefcase className="h-5 w-5 text-primary" />
              Recommended Jobs
            </CardTitle>
            <CardDescription>Jobs matched to your skills and profile</CardDescription>
          </CardHeader>
          <CardContent>
            <JobMatchList />
          </CardContent>
        </Card>
      </main>
    </div>
  );
};

export default WorkerDashboard;