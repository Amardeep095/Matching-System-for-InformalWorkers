import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { Search, Star, MapPin, Briefcase } from "lucide-react";

const WorkerSearchFilters = () => {
  const [workers, setWorkers] = useState<any[]>([]);
  const [filteredWorkers, setFilteredWorkers] = useState<any[]>([]);
  const [filters, setFilters] = useState({
    searchQuery: "",
    location: "",
    minTrustScore: 0,
    availableOnly: false,
    skills: "",
  });
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    loadWorkers();
  }, []);

  useEffect(() => {
    applyFilters();
  }, [filters, workers]);

  const loadWorkers = async () => {
    setLoading(true);
    try {
      const { data: workerProfiles } = await supabase
        .from("worker_profiles")
        .select(`
          *,
          profiles:user_id (
            full_name,
            email,
            location
          )
        `);

      if (workerProfiles) {
        const workersWithTrust = await Promise.all(
          workerProfiles.map(async (worker) => {
            const { data: trustData } = await supabase
              .from("trust_scores")
              .select("trust_score")
              .eq("worker_id", worker.user_id)
              .order("created_at", { ascending: false })
              .limit(1)
              .maybeSingle();

            return {
              ...worker,
              profile: Array.isArray(worker.profiles) ? worker.profiles[0] : worker.profiles,
              trust_score: trustData?.trust_score || 0,
            };
          })
        );

        setWorkers(workersWithTrust);
        setFilteredWorkers(workersWithTrust);
      }
    } catch (error) {
      console.error("Error loading workers:", error);
    } finally {
      setLoading(false);
    }
  };

  const applyFilters = () => {
    let filtered = [...workers];

    if (filters.searchQuery) {
      filtered = filtered.filter((w) =>
        w.profile?.full_name?.toLowerCase().includes(filters.searchQuery.toLowerCase())
      );
    }

    if (filters.location) {
      filtered = filtered.filter((w) =>
        w.profile?.location?.toLowerCase().includes(filters.location.toLowerCase())
      );
    }

    if (filters.minTrustScore > 0) {
      filtered = filtered.filter((w) => w.trust_score >= filters.minTrustScore);
    }

    if (filters.availableOnly) {
      filtered = filtered.filter((w) => w.availability === true);
    }

    if (filters.skills) {
      const skillsArray = filters.skills.split(",").map(s => s.trim().toLowerCase());
      filtered = filtered.filter((w) =>
        w.skills?.some((skill: string) =>
          skillsArray.some(fs => skill.toLowerCase().includes(fs))
        )
      );
    }

    setFilteredWorkers(filtered);
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Search Workers</CardTitle>
          <CardDescription>Filter and find the perfect workers for your jobs</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <Label htmlFor="search">Search by Name</Label>
            <Input
              id="search"
              placeholder="Search worker name..."
              value={filters.searchQuery}
              onChange={(e) => setFilters({ ...filters, searchQuery: e.target.value })}
            />
          </div>
          <div>
            <Label htmlFor="location">Location</Label>
            <Input
              id="location"
              placeholder="Filter by location..."
              value={filters.location}
              onChange={(e) => setFilters({ ...filters, location: e.target.value })}
            />
          </div>
          <div>
            <Label htmlFor="skills">Skills (comma-separated)</Label>
            <Input
              id="skills"
              placeholder="e.g., Plumbing, Welding"
              value={filters.skills}
              onChange={(e) => setFilters({ ...filters, skills: e.target.value })}
            />
          </div>
          <div>
            <Label>Minimum Trust Score: {filters.minTrustScore}</Label>
            <Slider
              value={[filters.minTrustScore]}
              onValueChange={(value) => setFilters({ ...filters, minTrustScore: value[0] })}
              max={100}
              step={5}
              className="mt-2"
            />
          </div>
          <div className="flex items-center space-x-2">
            <Switch
              id="available"
              checked={filters.availableOnly}
              onCheckedChange={(checked) => setFilters({ ...filters, availableOnly: checked })}
            />
            <Label htmlFor="available">Available Only</Label>
          </div>
          <Button onClick={loadWorkers} variant="outline" className="w-full">
            <Search className="mr-2 h-4 w-4" />
            Refresh Search
          </Button>
        </CardContent>
      </Card>

      <div className="space-y-4">
        <div className="flex justify-between items-center">
          <h3 className="text-lg font-semibold">
            {filteredWorkers.length} Worker{filteredWorkers.length !== 1 ? "s" : ""} Found
          </h3>
        </div>

        {loading ? (
          <p className="text-muted-foreground">Loading workers...</p>
        ) : filteredWorkers.length === 0 ? (
          <Card>
            <CardContent className="py-8 text-center text-muted-foreground">
              No workers found matching your criteria
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-4">
            {filteredWorkers.map((worker) => (
              <Card key={worker.id} className="hover:shadow-lg transition-shadow">
                <CardContent className="pt-6">
                  <div className="flex justify-between items-start">
                    <div className="space-y-2 flex-1">
                      <div className="flex items-center gap-2">
                        <h4 className="font-semibold text-lg">{worker.profile?.full_name}</h4>
                        {worker.availability && (
                          <Badge variant="default" className="bg-success text-success-foreground">
                            Available
                          </Badge>
                        )}
                      </div>
                      <div className="flex items-center gap-4 text-sm text-muted-foreground">
                        <span className="flex items-center gap-1">
                          <MapPin className="h-3 w-3" />
                          {worker.profile?.location || "Location not set"}
                        </span>
                        <span className="flex items-center gap-1">
                          <Briefcase className="h-3 w-3" />
                          {worker.experience_years || 0} years exp.
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-2 mt-2">
                        {worker.skills?.map((skill: string, idx: number) => (
                          <Badge key={idx} variant="secondary">
                            {skill}
                          </Badge>
                        ))}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="flex items-center gap-1 text-primary font-bold">
                        <Star className="h-4 w-4 fill-primary" />
                        <span className="text-2xl">{worker.trust_score.toFixed(1)}</span>
                      </div>
                      <p className="text-xs text-muted-foreground">Trust Score</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default WorkerSearchFilters;
