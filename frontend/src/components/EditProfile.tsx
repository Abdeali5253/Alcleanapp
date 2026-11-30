import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ChevronLeft, Save } from "lucide-react";
import { authService, User } from "../lib/auth";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Label } from "./ui/label";
import { toast } from "sonner";
import { Logo } from "./Logo";

export function EditProfile() {
  const navigate = useNavigate();
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    const user = authService.getCurrentUser();
    if (!user) {
      navigate("/account");
      return;
    }
    setCurrentUser(user);
    
    // Pre-fill form
    const nameParts = user.name?.split(/\s+/) || [];
    setFirstName(user.firstName || nameParts[0] || "");
    setLastName(user.lastName || nameParts.slice(1).join(" ") || "");
    setEmail(user.email);
    setPhone(user.phone || "");
  }, [navigate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);

    try {
      // Combine first and last name
      const name = `${firstName.trim()} ${lastName.trim()}`.trim();

      // Save through the ERP and refresh secure session storage before reporting success.
      const updatedUser: User = {
        ...currentUser!,
        name,
        firstName,
        lastName,
        email,
        phone
      };
      
      await authService.updateProfile(updatedUser);
      toast.success("Profile updated successfully!");
      
      setTimeout(() => {
        navigate("/account");
      }, 1000);
    } catch (error) {
      console.error('Profile update error:', error);
      toast.error(error instanceof Error ? error.message : "Failed to update profile");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 pb-20">
      <header className="bg-white border-b border-gray-200 sticky top-0 z-40 safe-top">
        <div className="max-w-md mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <button 
              onClick={() => {
                if (window.history.length > 1) {
                  navigate(-1);
                  return;
                }
                navigate("/account");
              }}
              className="p-2 hover:bg-gray-100 rounded-lg"
            >
              <ChevronLeft size={24} className="text-gray-700" />
            </button>
            <div className="flex-1 flex justify-center">
              <Logo />
            </div>
            <div className="w-10" /> {/* Spacer for centering */}
          </div>
        </div>
      </header>

      <main className="max-w-md mx-auto px-4 py-6">
        <div className="mb-6">
          <h1 className="text-gray-900 text-2xl mb-2">
            Edit Profile
          </h1>
          <p className="text-gray-600">
            Update your personal information
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="bg-white rounded-2xl p-6 border border-gray-200 space-y-4">
            <div>
              <Label htmlFor="firstName">First Name</Label>
              <Input
                id="firstName"
                type="text"
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                placeholder="John"
                required
                className="mt-1"
              />
            </div>

            <div>
              <Label htmlFor="lastName">Last Name</Label>
              <Input
                id="lastName"
                type="text"
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                placeholder="Doe"
                required
                className="mt-1"
              />
            </div>

            <div>
              <Label htmlFor="email">Email Address</Label>
              <Input
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="mt-1"
              />
              <p className="text-xs text-gray-500 mt-1">Used for order receipts when provided.</p>
            </div>

            <div>
              <Label htmlFor="phone">Mobile number</Label>
              <Input
                id="phone"
                type="tel"
                value={phone}
                disabled
                className="mt-1 bg-gray-50 text-gray-500 cursor-not-allowed"
              />
              <p className="text-xs text-gray-500 mt-1">Your verified mobile is the account identity and cannot be edited here.</p>
            </div>
          </div>

          <Button
            type="submit"
            disabled={isSaving}
            className="w-full bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-dark)] flex items-center justify-center gap-2"
          >
            <Save size={20} />
            {isSaving ? "Saving..." : "Save Changes"}
          </Button>
        </form>
      </main>
    </div>
  );
}
