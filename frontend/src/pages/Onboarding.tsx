import { lazy, Suspense, useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Drumstick,
  Egg,
  Leaf,
  Moon,
  Sun,
  Sprout,
  Wallet,
} from "lucide-react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Brand } from "@/components/Brand";
import { useAddress } from "@/hooks/useAddress";
import { useProfile } from "@/hooks/useProfile";
import { diets, saveProfile } from "@/api/profile";
import { problem } from "@/api/client";
import { queryClient, signOut } from "@/store/auth";
import { useUI } from "@/store/ui";
import "./onboarding.css";

const AddressPicker = lazy(() =>
  import("@/components/map/AddressPicker").then((m) => ({
    default: m.AddressPicker,
  })),
);
const options = [
  { key: "veg", icon: Leaf, description: "Vegetarian dishes without eggs" },
  {
    key: "jain",
    icon: Sprout,
    description: "Only Jain-friendly vegetarian dishes",
  },
  { key: "eggetarian", icon: Egg, description: "Vegetarian dishes and eggs" },
  {
    key: "nonveg",
    icon: Drumstick,
    description: "All dishes, including meat and seafood",
  },
] as const;
const allergens = {
  peanut: "Peanut",
  tree_nut: "Tree nuts",
  dairy: "Dairy",
  gluten: "Gluten",
  soy: "Soy",
  egg: "Egg",
  shellfish: "Shellfish",
};
const steps = ["Diet", "Preferences", "Address"];
const schema = z.object({
  diet: z.enum(["veg", "jain", "eggetarian", "nonveg"], {
    error: "Choose a diet to continue.",
  }),
  allergens: z.array(z.string()),
  budget: z
    .number({ error: "Enter your budget." })
    .int("Enter whole rupees.")
    .min(1, "Enter at least ₹1.")
    .max(1000000, "Maximum budget is ₹10,00,000."),
});
export function Onboarding() {
  const [step, go] = useState(0);
  const [error, report] = useState("");
  const { dark, toggle } = useUI();
  const { key } = useProfile();
  const address = useAddress();
  const heading = useRef<HTMLHeadingElement>(null);
  const {
    register,
    watch,
    setValue,
    trigger,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(schema),
    mode: "onChange",
    defaultValues: { allergens: [], budget: 500 },
  });
  const diet = watch("diet"),
    excluded = watch("allergens");
  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }, [step]);
  const finish = handleSubmit(async (values) => {
    if (!navigator.onLine) {
      report("Reconnect before saving your profile.");
      return;
    }
    try {
      report("");
      const profile = await saveProfile({ ...values, ...address.payload() });
      queryClient.setQueryData(key, profile);
    } catch (err) {
      report(problem(err));
    }
  });
  return (
    <main className="onboard">
      <div className="setupHeader row between">
        <Brand />
        <div className="row">
          <button
            className="icon"
            aria-label={dark ? "Use light theme" : "Use dark theme"}
            onClick={toggle}
          >
            {dark ? <Sun size={18} /> : <Moon size={18} />}
          </button>
          <button className="exit" onClick={() => void signOut()}>
            Sign out
          </button>
        </div>
      </div>
      <section className="setupBody">
        <div className="row between setupIntro">
          <span>Set up your profile</span>
          <span>Step {step + 1} of 3</span>
        </div>
        <ol aria-label="Profile setup">
          {steps.map((name, i) => (
            <li
              key={name}
              aria-current={step === i ? "step" : undefined}
              className={step >= i ? "past" : ""}
            >
              {i < step && <Check size={14} />}
              {name}
            </li>
          ))}
        </ol>
        <form
          noValidate
          onSubmit={async (e) => {
            e.preventDefault();
            if (isSubmitting) return;
            if (step === 2) {
              if (address.complete) await finish(e);
              return;
            }
            if (
              await trigger(step === 0 ? "diet" : "budget", {
                shouldFocus: true,
              })
            )
              go(step + 1);
          }}
        >
          <h1 ref={heading} tabIndex={-1}>
            {
              [
                "What do you eat?",
                "Any foods to avoid?",
                "Where should we deliver?",
              ][step]
            }
          </h1>
          <p className="setupHint">
            {
              [
                "Choose a diet to filter your menu. You can change it later.",
                "Select all your allergens. Leave them blank if none apply.",
                "Search a neighbourhood or move the pin to your entrance.",
              ][step]
            }
          </p>
          {step === 0 && (
            <>
              <fieldset className="dietRows">
                <legend className="sr-only">Choose your diet</legend>
                {options.map(({ key, icon: Icon, description }) => (
                  <label key={key} className={"dietChoice " + key}>
                    <input type="radio" value={key} {...register("diet")} />
                    <span className="dietArt">
                      <Icon size={23} />
                    </span>
                    <span>
                      {diets[key]}
                      <small>{description}</small>
                    </span>
                    <span className="choiceMark">
                      {diet === key && <Check size={14} />}
                    </span>
                  </label>
                ))}
              </fieldset>
              {errors.diet && (
                <p role="alert" className="error">
                  {errors.diet.message}
                </p>
              )}
            </>
          )}
          {step === 1 && (
            <>
              <fieldset className="allergenGrid">
                <legend className="sr-only">Allergens</legend>
                {Object.entries(allergens).map(([value, label]) => (
                  <label key={value}>
                    <input
                      type="checkbox"
                      value={value}
                      {...register("allergens")}
                    />
                    {excluded.includes(value) && <Check size={15} />} {label}
                  </label>
                ))}
              </fieldset>
              <label className="budgetLabel">
                <span className="row">
                  <Wallet size={20} />
                  Budget per order (₹)
                </span>
                <input
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={1000000}
                  {...register("budget", { valueAsNumber: true })}
                  aria-invalid={!!errors.budget}
                />
              </label>
              {errors.budget && (
                <p className="error" role="alert">
                  {errors.budget.message}
                </p>
              )}
              <div className="wrap">
                {[200, 300, 500, 750].map((n) => (
                  <button
                    className="pill"
                    key={n}
                    type="button"
                    aria-pressed={watch("budget") === n}
                    onClick={() =>
                      setValue("budget", n, { shouldValidate: true })
                    }
                  >
                    ₹{n}
                  </button>
                ))}
              </div>
              <p className="setupHint">
                Genie will ask before going over this amount.
              </p>
            </>
          )}
          {step === 2 && (
            <Suspense
              fallback={
                <div role="status" className="mapLoading">
                  Loading map…
                </div>
              }
            >
              <AddressPicker state={address} />
            </Suspense>
          )}
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
          <div className="row setupButtons">
            {step > 0 && (
              <button
                type="button"
                disabled={isSubmitting || address.locating}
                className="back row"
                onClick={() => {
                  report("");
                  go(step - 1);
                }}
              >
                <ArrowLeft size={17} />
                Back
              </button>
            )}
            <button
              className="cta"
              disabled={isSubmitting || (step === 2 && !address.complete)}
            >
              {isSubmitting
                ? "Saving…"
                : step === 2
                  ? "Finish setup"
                  : "Continue"}{" "}
              <ArrowRight size={17} />
            </button>
          </div>
        </form>
      </section>
    </main>
  );
}
