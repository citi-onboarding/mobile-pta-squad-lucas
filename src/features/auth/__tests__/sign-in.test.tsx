import { jsonResponse, mockFetch } from "@test/mocks/http";
import { renderWithProviders, screen, userEvent, waitFor } from "@test/render";

import { ManagerApp } from "../index";

const fetchMock = mockFetch();
const secureStore = jest.requireMock("expo-secure-store") as {
  __data: Map<string, string>;
};

const TOKEN = "T".repeat(43);

function user(role: string) {
  return {
    id: "7c9e6679-7425-40de-944b-e07fc1f90ae7",
    name: "Fernanda Lima",
    email: "fernanda@distrilux.com.br",
    role,
    erpSellerName: null,
  };
}

function loginSuccess(role = "MANAGER") {
  return jsonResponse({
    user: user(role),
    accessToken: TOKEN,
    tokenType: "Bearer",
  });
}

const NETWORK_MESSAGE =
  "Não foi possível conectar ao servidor. Verifique sua conexão e tente novamente.";
const SERVER_MESSAGE =
  "O servidor não conseguiu responder corretamente. Tente novamente em instantes.";
const REFUSED_MESSAGE = "Este app é exclusivo para a gerência.";

async function renderApp() {
  await renderWithProviders(<ManagerApp />);
}

/** Asserts (instead of throwing from a `getBy`) that the form is on screen. */
function formControls() {
  const email = screen.queryByLabelText("E-mail");
  const password = screen.queryByLabelText("Senha");
  const submit = screen.queryByRole("button", { name: /Entrar|Entrando/ });
  expect(email).toBeOnTheScreen();
  expect(password).toBeOnTheScreen();
  expect(submit).toBeOnTheScreen();
  return { email: email!, password: password!, submit: submit! };
}

async function signIn(email: string, password: string) {
  const form = formControls();
  if (email) await userEvent.type(form.email, email);
  if (password) await userEvent.type(form.password, password);
  await userEvent.press(form.submit);
}

function loginCalls() {
  return fetchMock.mock.calls.filter(([url]) =>
    String(url).endsWith("/api/v1/auth/login"),
  );
}

function expectNothingStored() {
  expect(secureStore.__data.size).toBe(0);
}

describe("Sign-in form", () => {
  it("shows the sign-in form on first launch without a session", async () => {
    await renderApp();

    expect(screen.queryByText("Comercial")).toBeOnTheScreen();
    expect(
      screen.queryByText("Entre com o mesmo e-mail e senha do portal."),
    ).toBeOnTheScreen();
    formControls();
    expect(
      screen.queryByText(/cadastr|Esqueci|recuper/i),
    ).not.toBeOnTheScreen();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("shows the field labels on screen", async () => {
    await renderApp();

    await waitFor(() =>
      expect(screen.queryByText("Comercial")).toBeOnTheScreen(),
    );
    expect(screen.queryByText("E-mail")).toBeOnTheScreen();
    expect(screen.queryByText("Senha")).toBeOnTheScreen();
  });

  it("masks the password and exposes accessible roles and labels", async () => {
    await renderApp();

    const { password } = formControls();

    expect(password.props.secureTextEntry).toBe(true);
    expect(screen.queryByRole("button", { name: "Entrar" })).toBeOnTheScreen();
  });
});

describe("Sign-in submission", () => {
  it("sends the trimmed email, the untouched password and the mobile client", async () => {
    fetchMock.mockResolvedValueOnce(loginSuccess());
    await renderApp();

    await signIn(" fernanda@distrilux.com.br ", " s3nha com espaço ");

    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("http://api.test/api/v1/auth/login");
    expect(init.method).toBe("POST");
    expect(JSON.parse(init.body)).toEqual({
      email: "fernanda@distrilux.com.br",
      password: " s3nha com espaço ",
      client: "mobile",
    });
  });

  it("sends no Authorization header on sign-in", async () => {
    fetchMock.mockResolvedValueOnce(loginSuccess());
    await renderApp();

    await signIn("fernanda@distrilux.com.br", "segredo");

    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    const headers = Object.keys(fetchMock.mock.calls[0][1].headers).map((k) =>
      k.toLowerCase(),
    );
    expect(headers).not.toContain("authorization");
  });

  it("refuses empty fields locally and sends nothing", async () => {
    await renderApp();

    await signIn("", "");

    await waitFor(() =>
      expect(screen.queryByText("Informe o e-mail.")).toBeOnTheScreen(),
    );
    expect(screen.queryByText("Informe a senha.")).toBeOnTheScreen();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("shows 'Entrando…' disabled and hides the earlier failure while pending", async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({}, { status: 401 }));
    await renderApp();
    await signIn("fernanda@distrilux.com.br", "errada");
    await waitFor(() =>
      expect(
        screen.queryByText("E-mail ou senha incorretos"),
      ).toBeOnTheScreen(),
    );

    fetchMock.mockReturnValueOnce(new Promise(() => {}));
    await userEvent.press(formControls().submit);

    await waitFor(() =>
      expect(
        screen.queryByRole("button", { name: "Entrando…" }),
      ).toBeDisabled(),
    );
    expect(
      screen.queryByText("E-mail ou senha incorretos"),
    ).not.toBeOnTheScreen();
  });

  it("does not sign in on a response outside the contract", async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({ ok: true }));
    await renderApp();

    await signIn("fernanda@distrilux.com.br", "segredo");

    await waitFor(() =>
      expect(screen.queryByText(SERVER_MESSAGE)).toBeOnTheScreen(),
    );
    expectNothingStored();
    formControls();
  });
});

describe("Sign-in failure messages", () => {
  const cases: [string, () => unknown, string][] = [
    [
      "401",
      () => jsonResponse({}, { status: 401 }),
      "E-mail ou senha incorretos",
    ],
    [
      "400",
      () => jsonResponse({}, { status: 400 }),
      "Não foi possível validar os dados. Confira o e-mail e a senha e tente novamente.",
    ],
    [
      "429",
      () => jsonResponse({}, { status: 429 }),
      "Muitas tentativas em pouco tempo. Aguarde um minuto e tente novamente.",
    ],
    ["500", () => jsonResponse({}, { status: 500 }), SERVER_MESSAGE],
  ];

  it.each(cases)(
    "maps %s to its message, keeps the email and stores nothing",
    async (_label, response, message) => {
      fetchMock.mockResolvedValueOnce(response());
      await renderApp();

      await signIn("fernanda@distrilux.com.br", "segredo");

      await waitFor(() =>
        expect(screen.queryByText(message)).toBeOnTheScreen(),
      );
      expect(screen.queryByLabelText("E-mail")).toHaveDisplayValue(
        "fernanda@distrilux.com.br",
      );
      expectNothingStored();
    },
  );

  it("maps a network failure to the connectivity message", async () => {
    fetchMock.mockRejectedValueOnce(new TypeError("Network request failed"));
    await renderApp();

    await signIn("fernanda@distrilux.com.br", "segredo");

    await waitFor(() =>
      expect(screen.queryByText(NETWORK_MESSAGE)).toBeOnTheScreen(),
    );
    expectNothingStored();
  });

  it("maps a timeout to the connectivity message", async () => {
    const abort = new Error("aborted");
    abort.name = "AbortError";
    fetchMock.mockRejectedValueOnce(abort);
    await renderApp();

    await signIn("fernanda@distrilux.com.br", "segredo");

    await waitFor(() =>
      expect(screen.queryByText(NETWORK_MESSAGE)).toBeOnTheScreen(),
    );
  });

  it("announces the failure to assistive technologies", async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({}, { status: 401 }));
    await renderApp();

    await signIn("fernanda@distrilux.com.br", "errada");

    await waitFor(() =>
      expect(screen.queryByRole("alert")).toHaveTextContent(
        "E-mail ou senha incorretos",
      ),
    );
  });

  it("lets the user try again after a failure", async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({}, { status: 500 }));
    await renderApp();
    await signIn("fernanda@distrilux.com.br", "segredo");
    await waitFor(() =>
      expect(screen.queryByText(SERVER_MESSAGE)).toBeOnTheScreen(),
    );

    fetchMock.mockResolvedValueOnce(loginSuccess());
    await userEvent.press(formControls().submit);

    await waitFor(() => expect(secureStore.__data.size).toBe(1));
    expect(loginCalls()).toHaveLength(2);
    expect(screen.queryByLabelText("Senha")).not.toBeOnTheScreen();
  });
});

describe("Manager sign-in", () => {
  it("stores the credential and the identity, never the password", async () => {
    fetchMock.mockResolvedValueOnce(loginSuccess());
    await renderApp();

    await signIn("fernanda@distrilux.com.br", "segredo-secreto");

    await waitFor(() => expect(secureStore.__data.size).toBe(1));
    const [raw] = [...secureStore.__data.values()];
    expect(JSON.parse(raw)).toEqual({
      credential: TOKEN,
      user: user("MANAGER"),
    });
    expect(raw).not.toContain("segredo-secreto");
    expect(screen.queryByLabelText("Senha")).not.toBeOnTheScreen();
  });
});

describe("Manager-only access", () => {
  it.each(["SELLER", "FINANCE", "ADMIN"])(
    "refuses %s, ends the server session with the received credential and stores nothing",
    async (role) => {
      fetchMock
        .mockResolvedValueOnce(loginSuccess(role))
        .mockResolvedValueOnce(jsonResponse(null, { status: 204 }));
      await renderApp();

      await signIn("vendedor@distrilux.com.br", "segredo");

      await waitFor(() =>
        expect(screen.queryByText(REFUSED_MESSAGE)).toBeOnTheScreen(),
      );
      await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
      const [url, init] = fetchMock.mock.calls[1];
      expect(url).toBe("http://api.test/api/v1/auth/logout");
      expect(init.method).toBe("POST");
      expect(init.headers.Authorization).toBe(`Bearer ${TOKEN}`);
      expectNothingStored();
      formControls();
    },
  );

  it("keeps the refusal when ending the server session fails", async () => {
    fetchMock
      .mockResolvedValueOnce(loginSuccess("SELLER"))
      .mockRejectedValueOnce(new TypeError("Network request failed"));
    await renderApp();

    await signIn("vendedor@distrilux.com.br", "segredo");

    await waitFor(() =>
      expect(screen.queryByText(REFUSED_MESSAGE)).toBeOnTheScreen(),
    );
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expectNothingStored();
  });
});
