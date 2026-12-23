import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { LogOut, MapPin, SlidersHorizontal, UserRound } from "lucide-react";
import { auth, signOut, useAuth } from "@/store/auth";
import { useProfile } from "@/hooks/useProfile";
import { diets } from "@/api/profile";
import { problem } from "@/api/client";
import "./profile.css";

const contact = z.object({
  name: z.string().trim().min(2, "Enter at least two characters.").max(100),
  phone: z
    .string()
    .transform((v) => v.replace(/[ ()-]/g, ""))
    .pipe(
      z
        .string()
        .regex(
          /^\+?[1-9]\d{9,14}$/,
          "Enter 10–15 digits including your country code.",
        ),
    ),
});
function Contact() {
  const { name, phone, email } = useAuth();
  const [notice, notify] = useState("");
  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting, isDirty },
  } = useForm({
    resolver: zodResolver(contact),
    defaultValues: { name, phone },
  });
  const save = handleSubmit(async (values) => {
    notify("");
    try {
      if (!auth) throw Error("Sign in again to edit your details.");
      const { error } = await auth.updateUser({ data: values });
      if (error) throw error;
      reset(values);
      notify("Contact details saved.");
    } catch (error) {
      setError("root", { message: problem(error) });
    }
  });
  return (
    <form
      className="receipt stack"
      onSubmit={save}
      onChange={() => notify("")}
      noValidate
    >
      <h2 className="row">
        <UserRound />
        Personal details
      </h2>
      <label>
        Full name
        <input
          autoComplete="name"
          {...register("name")}
          aria-invalid={!!errors.name}
        />
      </label>
      {errors.name && (
        <p className="error" role="alert">
          {errors.name.message}
        </p>
      )}
      <label>
        Sign-in email
        <input value={email} readOnly type="email" />
      </label>
      <label>
        Contact phone
        <input
          autoComplete="tel"
          type="tel"
          {...register("phone")}
          aria-invalid={!!errors.phone}
        />
      </label>
      {errors.phone && (
        <p className="error" role="alert">
          {errors.phone.message}
        </p>
      )}
      {errors.root && (
        <p className="error" role="alert">
          {errors.root.message}
        </p>
      )}
      {notice && <p role="status">{notice}</p>}
      <button className="cta cartAction" disabled={!isDirty || isSubmitting}>
        {isSubmitting ? "Saving…" : "Save details"}
      </button>
    </form>
  );
}
export function Profile({ edit }: { edit: () => void }) {
  const { profile } = useProfile();
  return (
    <section className="accountPage stack">
      <div className="wrap between">
        <h1>My profile</h1>
        <button className="pill" onClick={() => void signOut()}>
          <LogOut size={16} />
          Sign out
        </button>
      </div>
      <div className="profileGrid">
        <Contact />
        <div className="stack">
          <section className="receipt stack">
            <h2 className="row">
              <SlidersHorizontal />
              Food preferences
            </h2>
            <div className="wrap">
              <strong>{diets[profile.diet]}</strong> · ₹{profile.budget} per
              order
            </div>
            <div>
              <small>Allergens to exclude</small>
              <p>
                {profile.allergens
                  .map((a) => a.replaceAll("_", " "))
                  .join(", ") || "None selected"}
              </p>
            </div>
            <button className="textlink w-fit" onClick={edit}>
              Edit preferences
            </button>
          </section>
          <section className="receipt stack">
            <h2 className="row">
              <MapPin />
              Delivery address
            </h2>
            <p className="whitespace-pre-line">{profile.address}</p>
            <button className="textlink w-fit" onClick={edit}>
              Manage delivery
            </button>
          </section>
        </div>
      </div>
    </section>
  );
}
