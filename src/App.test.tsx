import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import App from "./App";
import { STORAGE_KEY } from "./services/settingsStorage";

describe("App storage", () => {
  // Node 25 has its own localStorage global that hides jsdom's, so bring one
  beforeEach(() => {
    const items = new Map<string, string>();
    vi.stubGlobal("localStorage", {
      getItem: (key: string) => items.get(key) ?? null,
      setItem: (key: string, value: string) => items.set(key, value),
    });
  });
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  const reload = () => {
    cleanup();
    render(<App />);
  };

  it("should keep a saved pattern after a reload", () => {
    render(<App />);
    fireEvent.click(screen.getByText("Patterns"));
    fireEvent.click(screen.getByText("New Box"));
    fireEvent.change(screen.getByPlaceholderText(/My Calm Pattern/), {
      target: { value: "Evening" },
    });
    fireEvent.click(screen.getByText("Save Pattern"));

    reload();

    // Still there, and still the active one
    expect(screen.getByText(/Evening •/)).toBeInTheDocument();
  });

  it("should keep a settings change after a reload", () => {
    render(<App />);
    const voice = () => screen.getAllByRole("switch")[1];
    expect(voice()).toHaveAttribute("aria-checked", "false");
    fireEvent.click(voice());

    reload();

    expect(voice()).toHaveAttribute("aria-checked", "true");
  });

  it.each(["not json", "null", '{"patterns":[{"id":"x"}],"visualization":"gone"}'])(
    "should fall back to the defaults when the saved data is %s",
    (saved) => {
      localStorage.setItem(STORAGE_KEY, saved);
      render(<App />);
      expect(screen.getByText(/Box 4s •/)).toBeInTheDocument();
    },
  );
});
