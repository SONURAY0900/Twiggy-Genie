import { create } from "zustand";
export const useUI = create<{ dark: boolean; toggle: () => void }>((set) => ({
  dark: localStorage.getItem("theme")
    ? localStorage.getItem("theme") === "dark"
    : matchMedia("(prefers-color-scheme: dark)").matches,
  toggle: () =>
    set(({ dark }) => {
      localStorage.setItem("theme", dark ? "light" : "dark");
      return { dark: !dark };
    }),
}));
