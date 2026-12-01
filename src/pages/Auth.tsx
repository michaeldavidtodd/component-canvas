import { useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Separator } from '@/components/ui/separator';
import { useAuth } from '@/hooks/useAuth';
import { parseConfirmRequest } from '@/lib/authConfirm';
import { useToast } from '@/hooks/use-toast';
import { UserCheck } from 'lucide-react';

const Auth = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { signIn, signUp, confirmEmail, switchToAnonymous } = useAuth();
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);

  // A confirmation link lands here with a `token_hash`. Verify it once and move
  // into the app. The ref keeps a re-render — or StrictMode's second effect pass
  // — from spending the same single-use token twice and reporting a false error.
  const confirmRequest = parseConfirmRequest(searchParams.toString());
  const verifyStarted = useRef(false);
  const [confirming, setConfirming] = useState(!!confirmRequest);
  const [confirmError, setConfirmError] = useState<string | null>(null);

  useEffect(() => {
    if (!confirmRequest || verifyStarted.current) return;
    verifyStarted.current = true;
    confirmEmail(confirmRequest).then(({ error }) => {
      setConfirming(false);
      if (error) {
        setConfirmError(error.message);
        return;
      }
      toast({ title: 'Email confirmed', description: 'Your account is ready.' });
      navigate('/app');
    });
  }, [confirmRequest, confirmEmail, navigate, toast]);

  // Marketing CTAs land here with ?mode=signup&email=... preselected.
  const defaultTab = searchParams.get('mode') === 'signup' ? 'signup' : 'signin';
  const prefillEmail = searchParams.get('email') ?? '';

  const [signInForm, setSignInForm] = useState({
    email: prefillEmail,
    password: ''
  });

  const [signUpForm, setSignUpForm] = useState({
    email: prefillEmail,
    password: '',
    username: ''
  });

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    console.log('🔧 Auth: Attempting sign in...', { email: signInForm.email });
    const { error } = await signIn(signInForm.email, signInForm.password);
    console.log('🔧 Auth: Sign in result:', { error: !!error, errorMessage: error?.message });

    if (error) {
      toast({
        title: "Error signing in",
        description: error.message,
        variant: "destructive"
      });
    } else {
      toast({
        title: "Welcome back!",
        description: "You've been signed in successfully."
      });
      // Add delay to ensure auth state is fully updated before navigation
      setTimeout(() => {
        navigate('/app');
      }, 500);
    }

    setLoading(false);
  };

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    const { error } = await signUp(signUpForm.email, signUpForm.password, signUpForm.username);

    if (error) {
      toast({
        title: "Error creating account",
        description: error.message,
        variant: "destructive"
      });
    } else {
      toast({
        title: "Account created!",
        description: "Please check your email to verify your account."
      });
    }

    setLoading(false);
  };

  const handleAnonymousAccess = () => {
    switchToAnonymous();
    toast({
      title: "Anonymous mode",
      description: "You can use the tool without saving changes."
    });
    navigate('/app');
  };

  if (confirming) {
    return (
      <main className="min-h-dvh bg-background flex items-center justify-center p-4">
        <Card className="w-full max-w-md">
          <CardHeader>
            <CardTitle>Confirming your email</CardTitle>
            <CardDescription>Checking that link — this takes a moment.</CardDescription>
          </CardHeader>
        </Card>
      </main>
    );
  }

  return (
    <main className="min-h-dvh bg-background flex items-center justify-center p-4">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center">
          <h1 className="text-2xl font-bold">Component Canvas</h1>
          <p className="text-muted-foreground mt-2">
            {defaultTab === 'signup' ? 'Sign-up is open and free' : 'Sign in to save your work'}
          </p>
        </div>

        {confirmError && confirmRequest && (
          <Alert variant="destructive">
            <AlertTitle>That confirmation link didn't work</AlertTitle>
            <AlertDescription>
              {confirmError} Sign in below if you already confirmed this address; otherwise sign up
              again with the same email to get a fresh link.
            </AlertDescription>
          </Alert>
        )}

        <Card>
          <CardHeader>
            <CardTitle>Authentication</CardTitle>
            <CardDescription>
              {defaultTab === 'signup'
                ? 'Create your account to save component library plans'
                : 'Sign in to save your component library plans'}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Tabs defaultValue={defaultTab} className="w-full">
              <TabsList className="grid w-full grid-cols-2">
                <TabsTrigger value="signin">Sign In</TabsTrigger>
                <TabsTrigger value="signup">Sign Up</TabsTrigger>
              </TabsList>

              <TabsContent value="signin" className="space-y-4">
                <form onSubmit={handleSignIn} className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="signin-email">Email</Label>
                    <Input
                      id="signin-email"
                      type="email"
                      placeholder="your@email.com"
                      value={signInForm.email}
                      onChange={(e) => setSignInForm({ ...signInForm, email: e.target.value })}
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="signin-password">Password</Label>
                    <Input
                      id="signin-password"
                      type="password"
                      placeholder="••••••••"
                      value={signInForm.password}
                      onChange={(e) => setSignInForm({ ...signInForm, password: e.target.value })}
                      required
                    />
                  </div>
                  <Button type="submit" className="w-full" disabled={loading}>
                    {loading ? "Signing in..." : "Sign In"}
                  </Button>
                </form>
              </TabsContent>

              <TabsContent value="signup" className="space-y-4">
                <form onSubmit={handleSignUp} className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="signup-username">Username (optional)</Label>
                    <Input
                      id="signup-username"
                      type="text"
                      placeholder="Your username"
                      value={signUpForm.username}
                      onChange={(e) => setSignUpForm({ ...signUpForm, username: e.target.value })}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="signup-email">Email</Label>
                    <Input
                      id="signup-email"
                      type="email"
                      placeholder="your@email.com"
                      value={signUpForm.email}
                      onChange={(e) => setSignUpForm({ ...signUpForm, email: e.target.value })}
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="signup-password">Password</Label>
                    <Input
                      id="signup-password"
                      type="password"
                      placeholder="••••••••"
                      value={signUpForm.password}
                      onChange={(e) => setSignUpForm({ ...signUpForm, password: e.target.value })}
                      required
                    />
                  </div>
                  <Button type="submit" className="w-full" disabled={loading}>
                    {loading ? "Creating account..." : "Create Account"}
                  </Button>
                </form>
              </TabsContent>
            </Tabs>

            <div className="mt-6">
              <Separator className="my-4" />
              <Button
                variant="outline"
                className="w-full"
                onClick={handleAnonymousAccess}
              >
                <UserCheck className="size-4 mr-2" />
                Continue as Guest (No Saving)
              </Button>
              <p className="text-xs text-muted-foreground text-center mt-2">
                Use the tool without creating an account. Your work won't be saved.
              </p>
            </div>
          </CardContent>
        </Card>
      </div>
    </main>
  );
};

export default Auth;
