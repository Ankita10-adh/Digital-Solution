import { cleanup, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";
import { endSession, renderApp } from "./helpers";

afterEach(endSession);
const T = { timeout: 12000 };

async function signIn(user, who, pw) {
  await user.type(await screen.findByLabelText(/email or username/i), who);
  await user.type(screen.getByLabelText(/password/i), pw);
  await user.click(screen.getByRole("button", { name: /^sign in$/i }));
}

describe("customer accounts and portal", () => {
  it("guests are sent to sign in when opening the portal", async () => {
    renderApp("/portal");
    expect(await screen.findByRole("heading", { name: /welcome back/i }, T)).toBeInTheDocument();
  });

  it("wrong password shows a clear error", async () => {
    const user = userEvent.setup();
    renderApp("/login");
    await signIn(user, "customer@example.com", "wrong-password");
    expect(await screen.findByText(/isn't right/i, {}, T)).toBeInTheDocument();
  });

  it("customer signs in, sees own request, opens it and sends a message", async () => {
    const user = userEvent.setup();
    renderApp("/login");
    await signIn(user, "customer@example.com", "DemoCustomer123!");
    expect(await screen.findByText(/hello, demo/i, {}, T)).toBeInTheDocument();
    expect(await screen.findByText("Website for my trading company", {}, T)).toBeInTheDocument();
    await user.click(screen.getByText("Website for my trading company"));
    expect(await screen.findByRole("heading", { name: "Conversation" }, T)).toBeInTheDocument();
    const msg = `Test message ${Date.now()}`;
    await user.type(screen.getByLabelText(/your message/i), msg);
    await user.click(screen.getByRole("button", { name: /^send$/i }));
    expect(await screen.findByText(msg, {}, T)).toBeInTheDocument();
  });

  it("customer can create a new request step by step", async () => {
    const user = userEvent.setup();
    renderApp("/login");
    await signIn(user, "customer@example.com", "DemoCustomer123!");
    await screen.findByText(/hello, demo/i, {}, T);
    await user.click(screen.getAllByRole("link", { name: /^new request$/i })[0]);
    await user.click(await screen.findByRole("radio", { name: /mobile app development/i }, T));
    await user.click(screen.getByRole("button", { name: /continue/i }));
    const title = await screen.findByLabelText(/request title/i);
    await user.clear(title);
    await user.click(screen.getByRole("button", { name: /continue/i }));
    expect(await screen.findByText(/short title/i)).toBeInTheDocument(); // validation stops empty details
    await user.type(title, "Shop app for Android");
    await user.type(screen.getByLabelText(/what should it do/i), "An app where customers browse products and order.");
    await user.click(screen.getByRole("button", { name: /continue/i }));
    expect(await screen.findByRole("heading", { name: /review and send/i })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /send request/i }));
    expect(await screen.findByText(/DS-\d{4}-\d{4}/, {}, T)).toBeInTheDocument();
    expect(await screen.findByText("Shop app for Android", {}, T)).toBeInTheDocument();
  });

  it("new visitor can register and lands in the portal", async () => {
    const user = userEvent.setup();
    renderApp("/register");
    await user.type(await screen.findByLabelText(/full name/i), "Maya Rai");
    await user.type(screen.getByLabelText(/^email/i), `maya${Date.now()}@example.com`);
    await user.type(screen.getByLabelText(/^password/i), "Sup3rStrong-Pass!");
    await user.click(screen.getByRole("button", { name: /create account/i }));
    expect(await screen.findByText(/hello, maya/i, {}, T)).toBeInTheDocument();
    expect(await screen.findByText(/no requests yet/i, {}, T)).toBeInTheDocument();
  });

  it("customer cannot open the staff dashboard (sent back to the portal)", async () => {
    const user = userEvent.setup();
    renderApp("/login");
    await signIn(user, "customer@example.com", "DemoCustomer123!");
    await screen.findByText(/hello, demo/i, {}, T);
    cleanup();                       // close the page but keep the signed-in session
    renderApp("/admin");
    expect(await screen.findByText(/hello, demo/i, {}, T)).toBeInTheDocument();
    expect(screen.queryByText(/new client requests/i)).not.toBeInTheDocument();
  });
});

describe("staff dashboard", () => {
  it("staff sign in and reach the dashboard and client requests", async () => {
    const user = userEvent.setup();
    renderApp("/login");
    await signIn(user, "staff", "StaffPass12345!");
    expect(await screen.findByText(/hello, sita/i, {}, T)).toBeInTheDocument();
    expect(await screen.findByText(/new client requests/i, {}, T)).toBeInTheDocument();
    await user.click(screen.getAllByRole("link", { name: /client requests/i })[0]);
    expect(await screen.findByRole("heading", { name: "Client requests" }, T)).toBeInTheDocument();
    expect(await screen.findByText("Website for my trading company", {}, T)).toBeInTheDocument();
    await user.click(screen.getByText("Website for my trading company"));
    const dialog = await screen.findByRole("dialog", {}, T);
    expect((await within(dialog).findAllByText(/Demo Customer/, {}, T)).length).toBeGreaterThan(0);
    expect(within(dialog).getByLabelText(/^status/i)).toBeInTheDocument();
  });

  it("staff can manage services (add form opens with new fields)", async () => {
    const user = userEvent.setup();
    renderApp("/login");
    await signIn(user, "staff", "StaffPass12345!");
    await screen.findByText(/hello, sita/i, {}, T);
    await user.click(screen.getAllByRole("link", { name: /^services$/i })[0]);
    expect(await screen.findByRole("heading", { name: "Services" }, T)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /add service/i }));
    expect(await screen.findByLabelText(/starting price/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/what's included/i)).toBeInTheDocument();
  });

  it("staff sends a quote and the customer sees it in the portal", async () => {
    const user = userEvent.setup();
    renderApp("/login");
    await signIn(user, "staff", "StaffPass12345!");
    await screen.findByText(/hello, sita/i, {}, T);
    await user.click(screen.getAllByRole("link", { name: /client requests/i })[0]);
    await user.click(await screen.findByText("Website for my trading company", {}, T));
    const dialog = await screen.findByRole("dialog", {}, T);
    await within(dialog).findByLabelText(/^status/i, {}, T);
    await user.selectOptions(within(dialog).getByLabelText(/^status/i), "quoted");
    await user.type(within(dialog).getByLabelText(/quote \(npr\)/i), "95000");
    await user.type(within(dialog).getByLabelText(/quote note/i), "Includes hosting for one year");
    await user.click(within(dialog).getByRole("button", { name: /save changes/i }));
    expect(await screen.findByText(/request updated/i, {}, T)).toBeInTheDocument();
    await user.type(within(dialog).getByLabelText(/^reply$/i), "Quote is ready, please have a look.");
    await user.click(within(dialog).getByRole("button", { name: /send reply/i }));
    expect(await within(dialog).findByText(/quote is ready/i, {}, T)).toBeInTheDocument();

    // now as the customer
    await endSession();
    cleanup();
    localStorage.clear();
    renderApp("/login");
    await signIn(user, "customer@example.com", "DemoCustomer123!");
    await user.click(await screen.findByText("Website for my trading company", {}, T));
    expect(await screen.findByText("NPR 95,000", {}, T)).toBeInTheDocument();
    expect(screen.getByText(/includes hosting for one year/i)).toBeInTheDocument();
    expect(await screen.findByText(/quote is ready/i, {}, T)).toBeInTheDocument();
  });
});
