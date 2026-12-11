import AsyncStorage from "@react-native-async-storage/async-storage";
import { mockFetch } from "@test/mocks/http";
import { screen, userEvent, waitFor } from "@test/render";
import {
  contracts,
  list,
  me,
  openApp,
  openProfileCard,
  seedSession,
  serve,
} from "@test/signed-in-app";
import { unlockChoice } from "@test/biometric-unlock";
import * as LocalAuthentication from "expo-local-authentication";

import { colors } from "@/styles/tokens";

const fetchMock = mockFetch();
const reader = jest.mocked(LocalAuthentication);

type ReaderAnswer = Awaited<ReturnType<typeof reader.authenticateAsync>>;

/** A device with a fingerprint enrolled; the reader answers with `answer`. */
function withReader(answer: { success: boolean; error?: string }) {
  reader.hasHardwareAsync.mockResolvedValue(true);
  reader.isEnrolledAsync.mockResolvedValue(true);
  reader.authenticateAsync.mockResolvedValue(answer as ReaderAnswer);
}

async function openCard() {
  await seedSession();
  serve(fetchMock, {
    "/api/v1/auth/me": me,
    "/api/v1/churn-risk": list,
    "/api/v1/contracts": () => contracts(),
  });
  await openApp();
  await screen.findByRole("header", { name: "Início" });
  await openProfileCard();
  await screen.findByRole("switch", { name: "Modo escuro" });
}

const unlockSwitch = () =>
  screen.findByRole("switch", { name: "Desbloqueio por digital" });

/** The stroke colour of the fingerprint icon inside the switch. */
function iconStroke() {
  let found: string | undefined;
  const visit = (node: unknown) => {
    if (found !== undefined || typeof node !== "object" || node === null)
      return;
    const { props, children } = node as {
      props?: { stroke?: string };
      children?: unknown[];
    };
    if (typeof props?.stroke === "string") found = props.stroke;
    children?.forEach(visit);
  };
  visit(screen.getByRole("switch", { name: "Desbloqueio por digital" }));
  return found;
}

/** The device storage refuses to write the unlock choice (a full disk). */
function failSavingTheChoice() {
  const storage = jest.mocked(AsyncStorage);
  const previous = storage.setItem.getMockImplementation();
  storage.setItem.mockImplementation((key, value) =>
    key === "preferences:biometric-unlock"
      ? Promise.reject(new Error("No space left on device"))
      : (previous?.(key, value) ?? Promise.resolve()),
  );
  restoreStorage = () => {
    if (previous) storage.setItem.mockImplementation(previous);
  };
}

let restoreStorage: (() => void) | null = null;

afterEach(() => {
  restoreStorage?.();
  restoreStorage = null;
});

beforeEach(() => {
  reader.hasHardwareAsync.mockResolvedValue(false);
  reader.isEnrolledAsync.mockResolvedValue(false);
});

describe("Fingerprint unlock switch on the profile card", () => {
  it("is not offered on a device without an enrolled fingerprint", async () => {
    await openCard();

    expect(
      screen.queryByRole("switch", { name: "Desbloqueio por digital" }),
    ).toBeNull();
  });

  it("starts off, and turns on only after the fingerprint is accepted", async () => {
    withReader({ success: true });
    await openCard();

    const toggle = await unlockSwitch();
    expect(toggle).not.toBeChecked();
    expect(reader.authenticateAsync).not.toHaveBeenCalled();

    await userEvent.press(toggle);

    await waitFor(() => expect(toggle).toBeChecked());
    expect(reader.authenticateAsync).toHaveBeenCalledTimes(1);
    expect(await unlockChoice.isOn()).toBe(true);
  });

  it("stays off, without a message, when the owner cancels the reader", async () => {
    withReader({ success: false, error: "user_cancel" });
    await openCard();

    const toggle = await unlockSwitch();
    await userEvent.press(toggle);

    await waitFor(() =>
      expect(reader.authenticateAsync).toHaveBeenCalledTimes(1),
    );
    expect(toggle).not.toBeChecked();
    expect(
      screen.queryByText("Não foi possível confirmar a digital."),
    ).toBeNull();
    expect(await unlockChoice.isOn()).toBe(false);
  });

  it("stays off and says so when the reader fails", async () => {
    withReader({ success: false, error: "lockout" });
    await openCard();

    await userEvent.press(await unlockSwitch());

    expect(
      await screen.findByText("Não foi possível confirmar a digital."),
    ).toBeOnTheScreen();
    expect(await unlockSwitch()).not.toBeChecked();
    expect(await unlockChoice.isOn()).toBe(false);
  });

  it("stays off and says so when the choice cannot be saved", async () => {
    withReader({ success: true });
    await openCard();
    failSavingTheChoice();

    const toggle = await unlockSwitch();
    await userEvent.press(toggle);

    expect(
      await screen.findByText("Não foi possível salvar a escolha."),
    ).toBeOnTheScreen();
    expect(toggle).not.toBeChecked();
    expect(await unlockChoice.isOn()).toBe(false);
  });

  it("stays on and says so when turning it off cannot be saved", async () => {
    withReader({ success: true });
    await unlockChoice.set(true);
    await openCard();
    const toggle = await unlockSwitch();
    await waitFor(() => expect(toggle).toBeChecked());
    failSavingTheChoice();

    await userEvent.press(toggle);

    expect(
      await screen.findByText("Não foi possível salvar a escolha."),
    ).toBeOnTheScreen();
    expect(toggle).toBeChecked();
    expect(await unlockChoice.isOn()).toBe(true);
  });

  it("turns off without asking for the fingerprint", async () => {
    withReader({ success: true });
    await unlockChoice.set(true);
    // Already on: opening the app asked for the fingerprint once.
    await openCard();
    reader.authenticateAsync.mockClear();

    const toggle = await unlockSwitch();
    await waitFor(() => expect(toggle).toBeChecked());

    await userEvent.press(toggle);

    await waitFor(() => expect(toggle).not.toBeChecked());
    expect(reader.authenticateAsync).not.toHaveBeenCalled();
    expect(await unlockChoice.isOn()).toBe(false);
  });

  it("is on when the card is opened again after the choice was made", async () => {
    withReader({ success: true });
    await unlockChoice.set(true);
    await openCard();

    expect(await unlockSwitch()).toBeChecked();
  });

  it("draws the icon navy in the light theme and white in the dark one", async () => {
    withReader({ success: true });
    await openCard();
    await unlockSwitch();
    expect(iconStroke()).toBe(colors.navy.DEFAULT);

    await userEvent.press(screen.getByRole("switch", { name: "Modo escuro" }));

    await waitFor(() => expect(iconStroke()).toBe(colors.surface));
  });
});
