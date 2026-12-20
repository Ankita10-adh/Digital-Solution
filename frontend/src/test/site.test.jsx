import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";
import { endSession, renderApp } from "./helpers";

afterEach(endSession);
const find = (text, opts) => screen.findByText(text, opts, { timeout: 10000 });

describe("public website", () => {
  it("home page shows hero, services, stats, FAQ and the call to action", async () => {
    renderApp("/");
    expect(await screen.findByRole("heading", { level: 1, name: /software your business can grow on/i }, { timeout: 10000 })).toBeInTheDocument();
    expect(await find("Mobile App Development")).toBeInTheDocument();
    expect(await find("How we work")).toBeInTheDocument();
    expect(await find(/How much does a website or app cost/i)).toBeInTheDocument();
    expect(screen.getAllByRole("link", { name: /start your project/i }).length).toBeGreaterThan(0);
  });

  it("services page lists each service with price and a request link", async () => {
    renderApp("/services");
    expect(await find("Cybersecurity Audits")).toBeInTheDocument();
    expect(screen.getAllByText(/From NPR/).length).toBeGreaterThan(3);
    expect(screen.getAllByRole("link", { name: /request this service/i })[0]).toHaveAttribute("href", expect.stringContaining("/portal/new?service="));
  });

  it("portfolio, blog, about and contact render", async () => {
    renderApp("/portfolio");
    expect(await find("Lakeside Stay Booking")).toBeInTheDocument();
    renderApp("/blog");
    expect(await find(/5 signs your business needs a custom system/i)).toBeInTheDocument();
    renderApp("/about");
    expect(await find("Meet the team")).toBeInTheDocument();
    renderApp("/contact");
    expect(await screen.findByRole("button", { name: /send message/i })).toBeInTheDocument();
  });

  it("contact form validates and then submits", async () => {
    const user = userEvent.setup();
    renderApp("/contact");
    await user.click(await screen.findByRole("button", { name: /send message/i }));
    expect(await screen.findByText(/enter a valid email address/i)).toBeInTheDocument();
    await user.type(screen.getByLabelText(/your name/i), "Test Visitor");
    await user.type(screen.getByLabelText(/^email/i), "visitor@example.com");
    await user.type(screen.getByLabelText(/subject/i), "Hello there");
    await user.type(screen.getByLabelText(/^message/i), "I would like a quote for a website.");
    await user.click(screen.getByRole("button", { name: /send message/i }));
    expect(await screen.findByText(/message sent/i, {}, { timeout: 10000 })).toBeInTheDocument();
  });

  it("unknown page shows the friendly 404", async () => {
    renderApp("/no/such/page");
    expect(await screen.findByText(/can't find that page/i)).toBeInTheDocument();
  });
});
