import { describe, expect, it } from "vitest";
import { displayProfileName, editableProfileName } from "./profile-name";

describe("profile name", () => {
  it("shows the welcome name for an automatically generated phone account", () => {
    expect(displayProfileName("phone-817011111111", "phone-817011111111@mock.local")).toBe("Hi, Closet");
    expect(editableProfileName("phone-817011111111", "phone-817011111111@mock.local")).toBe("");
  });

  it("shows the welcome name for an automatically generated email account", () => {
    expect(displayProfileName("alex", "alex@example.com")).toBe("Hi, Closet");
  });

  it("shows a name saved in My Profile", () => {
    expect(displayProfileName("Alex Tanaka", "alex@example.com")).toBe("Alex Tanaka");
    expect(editableProfileName("Alex Tanaka", "alex@example.com")).toBe("Alex Tanaka");
  });
});
