import { useState } from "react";
import { useForm } from "react-hook-form";
import { AuthLayout } from "@/components/layout/AuthForm";
import { auth, useAuth, useRecovery } from "@/store/auth";

type Fields = { email: string; password: string; confirm: string };

export default function Recovery({ reset = false }: { reset?: boolean }) {
  const [sent, setSent] = useState(false);
  const ready = useAuth((s) => s.ready);
  const valid = useRecovery((s) => s.valid);
  const {
    register,
    handleSubmit,
    getValues,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<Fields>();
  const submit = handleSubmit(async (values) => {
    if (!auth || (reset && !valid)) return;
    try {
      if (reset) {
        const { error } = await auth.updateUser({ password: values.password });
        if (error) {
          setError("root", {
            message:
              "Could not change your password. Choose a different password or request a fresh link.",
          });
          return;
        }
        await auth.signOut({ scope: "local" });
        sessionStorage.setItem(
          "loginNotice",
          "Password updated. Sign in with your new password.",
        );
        location.replace("/login");
      } else {
        const { error } = await auth.resetPasswordForEmail(
          values.email.trim(),
          { redirectTo: location.origin + "/reset-password" },
        );
        if (error && error.status !== 404) {
          setError("root", {
            message:
              error.status === 429
                ? "Too many requests. Wait before trying again."
                : "Could not send a reset link. Please try again.",
          });
          return;
        }
        setSent(true);
      }
    } catch {
      setError("root", {
        message: "Could not reach the account service. Please try again.",
      });
    }
  });
  return (
    <AuthLayout>
      {!auth ? (
        <p role="alert">Password recovery is unavailable.</p>
      ) : sent ? (
        <div className="stack" role="status">
          <h1>Check your email</h1>
          <p>
            If an account exists for this address, you’ll receive a link to
            reset your password.
          </p>
          <button className="textlink" onClick={() => setSent(false)}>
            Try another email
          </button>
        </div>
      ) : reset && !ready ? (
        <p role="status">Checking your link…</p>
      ) : reset && !valid ? (
        <div className="stack">
          <h1>Reset link unavailable</h1>
          <p>This link may have expired or already been used.</p>
          <a className="cta" href="/forgot-password">
            Request another link
          </a>
        </div>
      ) : (
        <>
          <h1>{reset ? "Choose a new password" : "Forgot password?"}</h1>
          <p>
            {reset
              ? "Use at least 8 characters."
              : "Enter your sign-in email to request a password reset link."}
          </p>
          <form onSubmit={submit} noValidate>
            {reset ? (
              <>
                <label>
                  New password
                  <input
                    type="password"
                    autoComplete="new-password"
                    {...register("password", {
                      required: "Enter a new password.",
                      minLength: {
                        value: 8,
                        message: "Use at least 8 characters.",
                      },
                      maxLength: 256,
                    })}
                    maxLength={256}
                  />
                </label>
                {errors.password && (
                  <small role="alert">{errors.password.message}</small>
                )}
                <label>
                  Confirm password
                  <input
                    type="password"
                    autoComplete="new-password"
                    {...register("confirm", {
                      validate: (v) =>
                        v === getValues("password") || "Passwords must match.",
                    })}
                  />
                </label>
                {errors.confirm && (
                  <small role="alert">{errors.confirm.message}</small>
                )}
              </>
            ) : (
              <>
                <label>
                  Email
                  <input
                    type="email"
                    autoComplete="email"
                    maxLength={254}
                    {...register("email", {
                      validate: (v) =>
                        /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v.trim()) ||
                        "Enter a valid email address.",
                    })}
                  />
                </label>
                {errors.email && (
                  <small role="alert">{errors.email.message}</small>
                )}
              </>
            )}
            {errors.root && (
              <p className="error" role="alert">
                {errors.root.message}
              </p>
            )}
            <button className="cta" disabled={isSubmitting}>
              {isSubmitting
                ? "Please wait…"
                : reset
                  ? "Update password"
                  : "Send reset link"}
            </button>
          </form>
        </>
      )}
      <div className="switch">
        <a href="/login">Back to sign in</a>
      </div>
    </AuthLayout>
  );
}
