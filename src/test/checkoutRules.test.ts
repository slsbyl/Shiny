import { describe, expect, it } from "vitest";
import {
  checkoutErrors,
  normalizePhone,
  type CheckoutFields,
} from "@/lib/checkoutRules";

const valid: CheckoutFields = {
  customerName: "Sara Ahmed",
  email: "sara@example.com",
  phone: "01012345678",
  governorate: "القاهرة",
  area: "Nasr City",
  street: "Makram Ebeid",
  building: "12",
  floor: "",
  apartment: "",
  landmark: "",
  notes: "",
};
const errorsWith = (change: Partial<CheckoutFields>) =>
  checkoutErrors({ ...valid, ...change });

describe("checkout rules", () => {
  it("accepts a complete, correct form", () => {
    expect(checkoutErrors(valid)).toEqual({});
  });

  describe("mobile number (EP + BVA on length)", () => {
    it.each([
      "01012345678",
      "01112345678",
      "01212345678",
      "01512345678",
      "+201012345678",
      "00201012345678",
      "010 1234 5678",
      "010-1234-5678",
      "٠١٠١٢٣٤٥٦٧٨",
    ])("accepts %s", (phone) =>
      expect(errorsWith({ phone }).phone).toBeUndefined(),
    );
    it.each([
      ["0101234567", "10 digits (one below 11)"],
      ["010123456789", "12 digits (one above 11)"],
      ["01312345678", "013 is not a mobile network"],
      ["02123456789", "landline prefix"],
      ["1012345678", "missing the leading 0"],
      ["01abc345678", "letters"],
      ["", "empty"],
    ])("refuses %s (%s)", (phone) =>
      expect(errorsWith({ phone }).phone).toBeDefined(),
    );
    it("stores every accepted form as 01XXXXXXXXX", () => {
      expect(normalizePhone("+20 101 234 5678")).toBe("01012345678");
      expect(normalizePhone("٠١٢٣٤٥٦٧٨٩٠")).toBe("01234567890");
    });
  });

  describe("full name", () => {
    it.each([
      "Sara Ahmed",
      "سارة أحمد",
      "Mary-Jane O'Neil",
      "  Sara   Ahmed  ",
    ])("accepts %s", (customerName) =>
      expect(errorsWith({ customerName }).customerName).toBeUndefined(),
    );
    it.each(["", "Sara", "Sara A", "Sara 123", "@@ ##"])(
      "refuses %s",
      (customerName) =>
        expect(errorsWith({ customerName }).customerName).toBeDefined(),
    );
  });

  describe("email", () => {
    it.each(["a@b.co", "sara.ahmed+shop@mail.example.com"])(
      "accepts %s",
      (email) => expect(errorsWith({ email }).email).toBeUndefined(),
    );
    it.each([
      "",
      "sara",
      "sara@",
      "sara@mail",
      "sara@mail.c",
      "sa ra@mail.com",
      "@mail.com",
    ])("refuses %s", (email) =>
      expect(errorsWith({ email }).email).toBeDefined(),
    );
  });

  describe("building number (BVA 1 to 99999)", () => {
    it.each(["1", "12", "12A", "12أ", "99999", "١٢"])(
      "accepts %s",
      (building) => expect(errorsWith({ building }).building).toBeUndefined(),
    );
    it.each(["", "0", "012", "100000", "abc", "12AB", "-5", "1.5"])(
      "refuses %s",
      (building) => expect(errorsWith({ building }).building).toBeDefined(),
    );
  });

  describe("floor (optional, BVA 0 to 99)", () => {
    it.each(["", "0", "1", "99", "أرضي", "Ground"])("accepts %s", (floor) =>
      expect(errorsWith({ floor }).floor).toBeUndefined(),
    );
    it.each(["100", "-1", "first", "3rd"])("refuses %s", (floor) =>
      expect(errorsWith({ floor }).floor).toBeDefined(),
    );
  });

  describe("apartment (optional, BVA 1 to 9999)", () => {
    it.each(["", "1", "5B", "9999"])("accepts %s", (apartment) =>
      expect(errorsWith({ apartment }).apartment).toBeUndefined(),
    );
    it.each(["0", "10000", "flat"])("refuses %s", (apartment) =>
      expect(errorsWith({ apartment }).apartment).toBeDefined(),
    );
  });

  describe("address text", () => {
    it("needs a governorate", () =>
      expect(errorsWith({ governorate: "" }).governorate).toBeDefined());
    it.each(["", "A", "12"])("refuses the area %s", (area) =>
      expect(errorsWith({ area }).area).toBeDefined(),
    );
    it.each(["9", "Street 9", "شارع التسعين"])(
      "accepts the street %s",
      (street) => expect(errorsWith({ street }).street).toBeUndefined(),
    );
    it.each(["", "---", "..."])("refuses the street %s", (street) =>
      expect(errorsWith({ street }).street).toBeDefined(),
    );
  });
});
