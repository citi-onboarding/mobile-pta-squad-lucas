import { jsonResponse, mockFetch } from "@test/mocks/http";
import {
  fireEvent,
  isHiddenFromAccessibility,
  screen,
  userEvent,
  within,
} from "@test/render";
import { findTabBar, login, openApp, serve } from "@test/signed-in-app";
import { TextInput } from "react-native";

import { haptics } from "@/services/haptics";

const fetchMock = mockFetch();

// The jest mock of TextInput records `focus()` on a shared function whose
// calls remember the input they ran on (`mock.contexts`).
const focus = TextInput.prototype.focus as unknown as jest.Mock;

/** The accessible labels of the inputs `focus()` was called on, in order. */
function focusedLabels() {
  return focus.mock.contexts.map(
    (input: { props: { accessibilityLabel?: string } }) =>
      input.props.accessibilityLabel,
  );
}

function loginCalls() {
  return fetchMock.mock.calls.filter(([url]) =>
    String(url).endsWith("/api/v1/auth/login"),
  );
}

/** Opens the app with no session and waits for the sign-in form. */
async function openSignIn() {
  await openApp();
  await screen.findByLabelText("E-mail");
}

beforeEach(() => {
  focus.mockClear();
});

describe("Sign-in scene", () => {
  it("is hidden from assistive technologies and holds no field or button", async () => {
    await openSignIn();

    const scene = screen.getByTestId("sign-in-scene", {
      includeHiddenElements: true,
    });

    expect(isHiddenFromAccessibility(scene)).toBe(true);
    // Hidden children are skipped by default: ask for them too.
    const hidden = { includeHiddenElements: true };
    expect(within(scene).queryByLabelText("E-mail", hidden)).toBeNull();
    expect(within(scene).queryByLabelText("Senha", hidden)).toBeNull();
    expect(within(scene).queryByRole("button", hidden)).toBeNull();
  });
});

describe("Password visibility", () => {
  it("reveals the typed password and renames the button", async () => {
    await openSignIn();
    await userEvent.type(screen.getByLabelText("Senha"), "segredo-forte");

    await userEvent.press(
      screen.getByRole("button", { name: "Mostrar senha" }),
    );

    expect(screen.getByLabelText("Senha").props.secureTextEntry).toBe(false);
    expect(screen.getByLabelText("Senha")).toHaveDisplayValue("segredo-forte");
    expect(
      screen.getByRole("button", { name: "Ocultar senha" }),
    ).toBeOnTheScreen();
  });

  it("hides it again and keeps what was typed", async () => {
    await openSignIn();
    await userEvent.type(screen.getByLabelText("Senha"), "segredo-forte");
    await userEvent.press(
      screen.getByRole("button", { name: "Mostrar senha" }),
    );

    await userEvent.press(
      screen.getByRole("button", { name: "Ocultar senha" }),
    );

    expect(screen.getByLabelText("Senha").props.secureTextEntry).toBe(true);
    expect(screen.getByLabelText("Senha")).toHaveDisplayValue("segredo-forte");
    expect(
      screen.getByRole("button", { name: "Mostrar senha" }),
    ).toBeOnTheScreen();
  });
});

describe("Keyboard and autofill on sign-in", () => {
  it("moves the cursor to the password on the email's next key", async () => {
    await openSignIn();
    await userEvent.type(
      screen.getByLabelText("E-mail"),
      "fernanda@distrilux.com.br",
    );
    focus.mockClear();

    await fireEvent(screen.getByLabelText("E-mail"), "submitEditing");

    expect(focusedLabels()).toEqual(["Senha"]);
  });

  it("submits from the password's go key like the button", async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({}, { status: 401 }));
    await openSignIn();
    await userEvent.type(
      screen.getByLabelText("E-mail"),
      " fernanda@distrilux.com.br ",
    );
    await userEvent.type(screen.getByLabelText("Senha"), "segredo-forte");

    await fireEvent(screen.getByLabelText("Senha"), "submitEditing");

    // The answer is waited for, so no update lands after the test.
    await screen.findByText("E-mail ou senha incorretos");
    expect(loginCalls()).toHaveLength(1);
    expect(JSON.parse(loginCalls()[0][1].body)).toEqual({
      email: "fernanda@distrilux.com.br",
      password: "segredo-forte",
      client: "mobile",
    });
  });

  it("refuses an empty password on the go key, as the button does", async () => {
    await openSignIn();
    await userEvent.type(
      screen.getByLabelText("E-mail"),
      "fernanda@distrilux.com.br",
    );

    await fireEvent(screen.getByLabelText("Senha"), "submitEditing");

    expect(await screen.findByText("Informe a senha.")).toBeOnTheScreen();
    expect(loginCalls()).toHaveLength(0);
  });

  it("declares the fields to the device's autofill", async () => {
    await openSignIn();

    expect(screen.getByLabelText("E-mail")).toHaveProp("autoComplete", "email");
    expect(screen.getByLabelText("E-mail")).toHaveProp(
      "textContentType",
      "username",
    );
    expect(screen.getByLabelText("E-mail")).toHaveProp("returnKeyType", "next");
    expect(screen.getByLabelText("Senha")).toHaveProp(
      "autoComplete",
      "current-password",
    );
    expect(screen.getByLabelText("Senha")).toHaveProp(
      "textContentType",
      "password",
    );
    expect(screen.getByLabelText("Senha")).toHaveProp("returnKeyType", "go");
  });
});

describe("Sign-in card background", () => {
  const layout = (height: number) => ({
    nativeEvent: { layout: { x: 0, y: 0, width: 342, height } },
  });

  it("takes the size of the latest measurement of the card", async () => {
    await openSignIn();
    const face = screen.getByTestId("sign-in-card-face");

    await fireEvent(face, "layout", layout(380));
    expect(screen.getByTestId("sign-in-card-art")).toHaveProp("height", 380);

    await fireEvent(face, "layout", layout(452));
    expect(screen.getByTestId("sign-in-card-art")).toHaveProp("width", 342);
    expect(screen.getByTestId("sign-in-card-art")).toHaveProp("height", 452);
  });
});

describe("Connection on a device that cannot draw the scene", () => {
  it("shows the home at once, with no flash and no vibration", async () => {
    const success = jest.spyOn(haptics, "success");
    const tap = jest.spyOn(haptics, "tap");
    serve(fetchMock, { "/api/v1/auth/login": login });
    await openSignIn();
    await userEvent.type(
      screen.getByLabelText("E-mail"),
      "fernanda@distrilux.com.br",
    );
    await userEvent.type(screen.getByLabelText("Senha"), "segredo-forte");

    await userEvent.press(screen.getByRole("button", { name: "Entrar" }));

    await findTabBar();
    expect(screen.queryByTestId("connection-flash")).toBeNull();
    expect(success).not.toHaveBeenCalled();
    expect(tap).not.toHaveBeenCalled();
  });
});
