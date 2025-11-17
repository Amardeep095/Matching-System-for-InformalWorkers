import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { MapPin, DollarSign, Clock } from "lucide-react";

const JobMatchList = () => {
  // Sample job matches - would come from database in production
  const matches = [
    {
      id: 1,
      title: "Construction Helper",
      company: "BuildRight Co.",
      location: "Downtown",
      matchScore: 92,
      budget: 150,
      duration: "2 weeks",
      skills: ["Construction", "Physical Labor"]
    },
    {
      id: 2,
      title: "Delivery Driver",
      company: "QuickDelivery",
      location: "City Center",
      matchScore: 88,
      budget: 120,
      duration: "1 week",
      skills: ["Driving", "Time Management"]
    },
    {
      id: 3,
      title: "Garden Maintenance",
      company: "Green Spaces",
      location: "Suburbs",
      matchScore: 85,
      budget: 100,
      duration: "3 days",
      skills: ["Gardening", "Landscaping"]
    }
  ];

  return (
    <div className="space-y-4">
      {matches.length === 0 ? (
        <div className="text-center py-8 text-muted-foreground">
          No job matches available yet. Complete your profile to get better matches!
        </div>
      ) : (
        matches.map((match) => (
          <Card key={match.id} className="hover:shadow-md transition-shadow">
            <CardHeader>
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <CardTitle className="text-lg">{match.title}</CardTitle>
                  <CardDescription>{match.company}</CardDescription>
                </div>
                <Badge variant="secondary" className="ml-4">
                  {match.matchScore}% Match
                </Badge>
              </div>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                <div className="flex flex-wrap gap-2">
                  {match.skills.map((skill, idx) => (
                    <Badge key={idx} variant="outline">{skill}</Badge>
                  ))}
                </div>
                <div className="flex items-center gap-4 text-sm text-muted-foreground">
                  <div className="flex items-center gap-1">
                    <MapPin className="h-4 w-4" />
                    {match.location}
                  </div>
                  <div className="flex items-center gap-1">
                    <DollarSign className="h-4 w-4" />
                    ${match.budget}
                  </div>
                  <div className="flex items-center gap-1">
                    <Clock className="h-4 w-4" />
                    {match.duration}
                  </div>
                </div>
                <div className="pt-2">
                  <Button className="w-full">View Details</Button>
                </div>
              </div>
            </CardContent>
          </Card>
        ))
      )}
      <div className="mt-4 p-4 bg-muted/50 rounded-lg">
        <p className="text-sm text-muted-foreground">
          <strong>Fair Matching:</strong> Jobs are matched based on your skills, location, 
          availability, and trust score. No biased attributes are used in the matching process.
        </p>
      </div>
    </div>
  );
};

export default JobMatchList;