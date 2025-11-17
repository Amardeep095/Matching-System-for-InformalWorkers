import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { Star } from "lucide-react";

interface RatingSubmissionFormProps {
  jobId?: string;
  workerId?: string;
  trigger?: React.ReactNode;
}

const RatingSubmissionForm = ({ jobId, workerId, trigger }: RatingSubmissionFormProps) => {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [jobs, setJobs] = useState<any[]>([]);
  const [workers, setWorkers] = useState<any[]>([]);
  const [formData, setFormData] = useState({
    job_id: jobId || "",
    worker_id: workerId || "",
    peer_rating: 5,
    client_feedback: 5,
    communication_score: 5,
    comment: "",
  });
  const { toast } = useToast();

  useEffect(() => {
    if (open && !jobId) {
      loadCompletedJobs();
    }
    if (open && !workerId) {
      loadWorkers();
    }
  }, [open]);

  const loadCompletedJobs = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data } = await supabase
        .from("jobs")
        .select("id, title, status")
        .eq("employer_id", user.id)
        .eq("status", "completed");

      setJobs(data || []);
    } catch (error) {
      console.error("Error loading jobs:", error);
    }
  };

  const loadWorkers = async () => {
    try {
      const { data: workerProfiles } = await supabase
        .from("worker_profiles")
        .select(`
          user_id,
          profiles:user_id (full_name)
        `);

      setWorkers(workerProfiles || []);
    } catch (error) {
      console.error("Error loading workers:", error);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Not authenticated");

      const { error } = await supabase.from("ratings").insert({
        employer_id: user.id,
        worker_id: formData.worker_id,
        job_id: formData.job_id || null,
        peer_rating: formData.peer_rating,
        client_feedback: formData.client_feedback,
        communication_score: formData.communication_score,
        comment: formData.comment,
      });

      if (error) throw error;

      // Trigger trust score recalculation
      await supabase.functions.invoke("calculate-trust-score", {
        body: { workerId: formData.worker_id },
      });

      toast({ title: "Rating submitted successfully!" });
      setFormData({
        job_id: jobId || "",
        worker_id: workerId || "",
        peer_rating: 5,
        client_feedback: 5,
        communication_score: 5,
        comment: "",
      });
      setOpen(false);
    } catch (error) {
      console.error("Error submitting rating:", error);
      toast({ title: "Failed to submit rating", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  const StarRating = ({ value, onChange, label }: { value: number; onChange: (val: number) => void; label: string }) => (
    <div>
      <Label>{label}</Label>
      <div className="flex gap-1 mt-1">
        {[1, 2, 3, 4, 5].map((star) => (
          <button
            key={star}
            type="button"
            onClick={() => onChange(star)}
            className="focus:outline-none transition-colors"
          >
            <Star
              className={`h-6 w-6 ${
                star <= value ? "fill-primary text-primary" : "text-muted-foreground"
              }`}
            />
          </button>
        ))}
        <span className="ml-2 text-sm text-muted-foreground">({value}/5)</span>
      </div>
    </div>
  );

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {trigger || (
          <Button variant="outline">
            <Star className="mr-2 h-4 w-4" />
            Rate Worker
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Submit Worker Rating</DialogTitle>
          <DialogDescription>
            Rate the worker's performance to help build their trust score
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          {!jobId && (
            <div>
              <Label htmlFor="job">Job (Optional)</Label>
              <Select value={formData.job_id} onValueChange={(value) => setFormData({ ...formData, job_id: value })}>
                <SelectTrigger>
                  <SelectValue placeholder="Select a job" />
                </SelectTrigger>
                <SelectContent>
                  {jobs.map((job) => (
                    <SelectItem key={job.id} value={job.id}>
                      {job.title}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
          {!workerId && (
            <div>
              <Label htmlFor="worker">Worker *</Label>
              <Select value={formData.worker_id} onValueChange={(value) => setFormData({ ...formData, worker_id: value })} required>
                <SelectTrigger>
                  <SelectValue placeholder="Select a worker" />
                </SelectTrigger>
                <SelectContent>
                  {workers.map((worker) => (
                    <SelectItem key={worker.user_id} value={worker.user_id}>
                      {worker.profiles?.full_name || "Unknown"}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
          <StarRating
            value={formData.peer_rating}
            onChange={(val) => setFormData({ ...formData, peer_rating: val })}
            label="Peer Rating (Work Quality)"
          />
          <StarRating
            value={formData.client_feedback}
            onChange={(val) => setFormData({ ...formData, client_feedback: val })}
            label="Client Feedback (Overall Satisfaction)"
          />
          <StarRating
            value={formData.communication_score}
            onChange={(val) => setFormData({ ...formData, communication_score: val })}
            label="Communication Score"
          />
          <div>
            <Label htmlFor="comment">Comment (Optional)</Label>
            <Textarea
              id="comment"
              value={formData.comment}
              onChange={(e) => setFormData({ ...formData, comment: e.target.value })}
              rows={3}
              placeholder="Share your experience working with this person..."
            />
          </div>
          <div className="flex justify-end gap-2 pt-4">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={loading || !formData.worker_id}>
              {loading ? "Submitting..." : "Submit Rating"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default RatingSubmissionForm;
