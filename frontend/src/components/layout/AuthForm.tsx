import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Link, Navigate } from "react-router-dom";
import {
  ArrowRight,
  Eye,
  EyeOff,
  Mail,
  LockKeyhole,
  UserRound,
  Phone,
  MailCheck,
  Sun,
  Moon,
} from "lucide-react";
import { Brand } from "../Brand";
import { authenticate } from "@/api/auth";
import { problem } from "@/api/client";
import { useAuth } from "@/store/auth";
import { useUI } from "@/store/ui";
import { Waiting } from "./ProtectedRoute";
import "./auth.css";

const fields = {
  name: {
    title: "Full name",
    icon: UserRound,
    type: "text",
    hint: "Your name",
    auto: "name",
  },
  email: {
    title: "Email",
    icon: Mail,
    type: "email",
    hint: "you@example.com",
    auto: "email",
  },
  phone: {
    title: "Phone number",
    icon: Phone,
    type: "tel",
    hint: "+91 98765 43210",
    auto: "tel",
  },
  password: {
    title: "Password",
    icon: LockKeyhole,
    type: "password",
    hint: "Enter your password",
    auto: "current-password",
  },
};
type Field = keyof typeof fields;
const schema = (signup: boolean) =>
  z.object({
    name: z
      .string()
      .trim()
      .max(100)
      .refine(
        (s) => !signup || s.length >= 2,
        "Enter at least two characters.",
      ),
    email: z.string().trim().max(254).email("Enter a valid email address."),
    phone: z
      .string()
      .transform((s) => s.replace(/[ ()-]/g, ""))
      .refine(
        (s) => !signup || /^\+?[1-9]\d{9,14}$/.test(s),
        "Enter 10–15 digits, including the country code if needed.",
      ),
    password: z.string().min(6, "Use at least 6 characters.").max(256),
  });
export function AuthForm({ mode }: { mode: "login" | "signup" }) {
  const signup = mode === "signup";
  const { ready, id } = useAuth();
  const { dark, toggle } = useUI();
  const [shown, show] = useState(false);
  const [verify, setVerify] = useState(false);
  const [slow, setSlow] = useState(false);
  const [notice] = useState(() => sessionStorage.getItem("loginNotice"));
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(schema(signup)),
    defaultValues: { name: "", phone: "", email: "", password: "" },
  });
  useEffect(() => {
    sessionStorage.removeItem("loginNotice");
  }, []);
  useEffect(() => {
    if (!isSubmitting) return;
    const timer = setTimeout(() => setSlow(true), 3000);
    return () => {
      clearTimeout(timer);
      setSlow(false);
    };
  }, [isSubmitting]);
  if (!ready) return <Waiting />;
  if (id) return <Navigate to="/" replace />;
  const submit = handleSubmit(async (data) => {
    try {
      const result = await authenticate(
        mode,
        signup ? data : { email: data.email, password: data.password },
      );
      setVerify(result === "verify");
    } catch (error) {
      setError("root", { message: problem(error) });
    }
  });
  return (
    <main className="access">
      <aside className="poster" aria-hidden="true">
        <img
          src="/pav-1440.webp"
          srcSet="/pav-1440.webp 1440w, /pav-2560.webp 2560w"
          sizes="max(50vw, 125vh)"
          width="2560"
          height="2060"
          loading="lazy"
          alt=""
        />
      </aside>
      <section className="entry">
        <div className="row between">
          <Brand />
          <button
            className="icon"
            aria-label={dark ? "Use light theme" : "Use dark theme"}
            onClick={toggle}
          >
            {dark ? <Sun size={19} /> : <Moon size={19} />}
          </button>
        </div>
        <div className="accessBody">
          {verify ? (
            <div className="stack" role="status">
              <MailCheck size={44} />
              <h1>Check your email</h1>
              <p>
                Follow the confirmation link in your inbox, then sign in to
                Twiggy Genie.
              </p>
              <Link className="cta" to="/login">
                Back to sign in
              </Link>
            </div>
          ) : (
            <>
              <h1>{signup ? "Create account" : "Sign in"}</h1>
              <p>
                {signup
                  ? "Set up your account to start ordering."
                  : "Use your email and password to sign in."}
              </p>
              {notice && <p role="status">{notice}</p>}
              <form noValidate onSubmit={submit}>
                {(Object.keys(fields) as Field[])
                  .filter((k) => signup || k === "email" || k === "password")
                  .map((k) => {
                    const { title, icon: Icon, type, hint, auto } = fields[k];
                    const password = k === "password";
                    return (
                      <div key={k}>
                        <label htmlFor={k}>{title}</label>
                        <div className="accessField">
                          <Icon size={18} aria-hidden="true" />
                          <input
                            {...register(k)}
                            id={k}
                            type={password && shown ? "text" : type}
                            placeholder={
                              password && signup
                                ? "At least 6 characters"
                                : hint
                            }
                            autoComplete={
                              signup && password ? "new-password" : auto
                            }
                            aria-invalid={!!errors[k]}
                            aria-describedby={
                              errors[k] ? k + "-error" : undefined
                            }
                          />
                          {password && (
                            <button
                              type="button"
                              aria-label={
                                shown ? "Hide password" : "Show password"
                              }
                              onClick={() => show(!shown)}
                            >
                              {shown ? <EyeOff size={18} /> : <Eye size={18} />}
                            </button>
                          )}
                        </div>
                        {errors[k] && (
                          <small className="error" id={k + "-error"}>
                            {errors[k].message}
                          </small>
                        )}
                      </div>
                    );
                  })}
                {errors.root && (
                  <div role="alert" className="error">
                    {errors.root.message}
                  </div>
                )}
                {slow && <span role="status">The server is waking up…</span>}
                <button className="cta" disabled={isSubmitting}>
                  {isSubmitting
                    ? "Please wait…"
                    : signup
                      ? "Create account"
                      : "Sign in"}
                  <ArrowRight size={18} />
                </button>
              </form>
              <div className="switch">
                {signup ? "Already have an account?" : "New to Twiggy Genie?"}{" "}
                <Link to={signup ? "/login" : "/signup"}>
                  {signup ? "Sign in" : "Create account"}
                </Link>
              </div>
            </>
          )}
        </div>
      </section>
    </main>
  );
}
