## MODIFIED Requirements

### Requirement: Sign-in form

When no session is active, the app SHALL ask the user to sign in. A live 3D scene (a socket, a plug and a hanging light bulb) SHALL fill the top of the screen, and below it a card SHALL show the title "Comercial", the text "Entre com o mesmo e-mail e senha do portal.", a field labelled "E-mail", a masked field labelled "Senha" and a button "Entrar". It MUST NOT offer self-registration or password recovery. Each field label MUST be visible on screen, above its field, whether the field is empty or filled. Every field and button MUST expose an accessible role and label. The scene is decoration: it MUST be hidden from assistive technologies, and no field or button MUST be inside it.

#### Scenario: First launch without a session

- **WHEN** the app opens with no stored session
- **THEN** the sign-in form is shown with the title, the text, both fields and the "Entrar" button, and nothing else of the app is shown

#### Scenario: Field labels are visible

- **WHEN** the sign-in form is shown
- **THEN** the texts "E-mail" and "Senha" are visible above their fields

#### Scenario: Password is masked and accessible

- **WHEN** the sign-in form is shown
- **THEN** the "Senha" field hides its content, and both fields and the button can be found by their accessible labels

#### Scenario: The scene is hidden from assistive technologies

- **WHEN** the sign-in form is shown
- **THEN** the scene is hidden from assistive technologies, and the fields and the button are not part of it

## ADDED Requirements

### Requirement: Password visibility

Beside the "Senha" field there SHALL be a button that shows or hides the typed password. The password MUST start hidden every time the form is shown. While the password is hidden the button SHALL be named "Mostrar senha"; while it is shown the button SHALL be named "Ocultar senha". Showing or hiding MUST NOT change or clear what was typed.

#### Scenario: Reveal the password

- **WHEN** the user types a password and chooses "Mostrar senha"
- **THEN** the typed text is readable in the field and the button is named "Ocultar senha"

#### Scenario: Hide the password again

- **WHEN** the password is shown and the user chooses "Ocultar senha"
- **THEN** the field hides its content again, the typed text is kept and the button is named "Mostrar senha"

### Requirement: Keyboard and autofill on sign-in

On the keyboard, the "E-mail" field's action key SHALL be "next" and choosing it SHALL move the cursor to the "Senha" field; the "Senha" field's action key SHALL be "go" and choosing it SHALL submit the form exactly as the "Entrar" button does, with the same validation messages and the same request. Both fields SHALL declare what they hold to the device's autofill and password manager: the email as the account name and the password as the current password, so that a saved login can be filled in.

#### Scenario: Next on the email moves to the password

- **WHEN** the user types an email and chooses the keyboard's "next" key
- **THEN** the cursor is in the "Senha" field

#### Scenario: Go on the password submits

- **WHEN** both fields are filled and the user chooses the keyboard's "go" key on the "Senha" field
- **THEN** the sign-in request is sent with the same content as choosing "Entrar"

#### Scenario: Go on an empty password is refused like the button

- **WHEN** the email is filled, the "Senha" field is empty and the user chooses the keyboard's "go" key
- **THEN** "Informe a senha." is shown next to the field and nothing is sent

#### Scenario: Fields are declared to autofill

- **WHEN** the sign-in form is shown
- **THEN** the "E-mail" field is declared as an email account name with the "next" key, and the "Senha" field as the current password with the "go" key

### Requirement: Connection into the home

When a manager's sign-in is accepted, the app SHALL play a short connection on the scene before the home: the plug goes into the socket, a pulse runs along the cable to the bulb, the bulb lights, and a flash grows from the bulb until it covers the whole screen. The home SHALL be put in place under the flash at the moment it covers the screen, with its header and tab bar, and the flash SHALL then fade away above them. The plug going in and the flash SHALL each give a short vibration on Android and iOS. The home MUST always be shown, no later than 1.4 seconds after the sign-in is accepted, even if the animation stops or a frame of it fails to draw. The home MUST NOT wait for the animation when the device cannot draw the scene (no 3D context available, or WebGL off in a browser) or asks for reduced motion: it SHALL be shown at once, with no flash. A refused sign-in MUST NOT play the connection.

#### Scenario: The connection plays before the home

- **WHEN** a manager signs in with correct credentials on a device that draws the scene
- **THEN** the home is not shown at the moment the sign-in is accepted, the plug-in vibration comes about 0.3 seconds later, the flash covers the screen after about 0.9 seconds and the home is shown then, under the flash

#### Scenario: The flash covers the screen and then goes away

- **WHEN** the connection reaches the bulb lighting
- **THEN** a flash is shown over the form before the home appears, and it is removed once it has faded

#### Scenario: A frame that fails to draw does not stop the connection

- **WHEN** a frame of the scene fails to draw during the connection
- **THEN** the following frames are still drawn and the home is shown at the same moment as without the failure

#### Scenario: The animation stops

- **WHEN** the scene stops drawing after the sign-in is accepted (the app was sent to the background, the GPU context was lost)
- **THEN** the home is shown no later than 1.4 seconds after the sign-in was accepted

#### Scenario: No 3D context

- **WHEN** a manager signs in on a device that cannot draw the scene
- **THEN** the home is shown at once, with no flash and no vibration, after a sign-in form that worked as it does with the scene

#### Scenario: Reduced motion

- **WHEN** a manager signs in while the device asks for reduced motion
- **THEN** the home is shown at once, with no flash and no vibration

#### Scenario: A refused sign-in plays no connection

- **WHEN** the backend refuses the credentials
- **THEN** no flash is shown, no vibration is given and the sign-in form stays with its message

### Requirement: Scene follows the device tilt

On Android and iOS, while the sign-in form is idle (not sending a sign-in, not playing the connection) and the device does not ask for reduced motion, the scene SHALL shift slightly with the tilt of the phone. The tilt MUST NOT be read on web, with reduced motion, or while a sign-in is pending or connecting, and it MUST NOT be read at all when the device has no motion sensor.

#### Scenario: Tilt is followed while idle

- **WHEN** the sign-in form is shown on a phone with a motion sensor
- **THEN** the motion sensor is being read

#### Scenario: No tilt while signing in

- **WHEN** the user chooses "Entrar" and the request is pending
- **THEN** the motion sensor is no longer being read

#### Scenario: No tilt with reduced motion

- **WHEN** the sign-in form is shown while the device asks for reduced motion
- **THEN** the motion sensor is not read

### Requirement: Sign-in card background follows the card

The card's background MUST cover the whole card and follow its height when the content changes, for example when a field message or a failure notice appears, on every platform. It SHALL be white where the card's gradient is not yet drawn, so that no hole shows on the scene.

#### Scenario: The background takes the card's height

- **WHEN** the card is measured at one height and then at a taller one
- **THEN** the background has the size of the latest measurement

### Requirement: Light status bar icons

On Android and iOS the system status bar icons (clock, battery, connection) SHALL be light on every screen of the app, signed in or not, because the top of each screen is navy. The icons MUST NOT change with the dark theme.

#### Scenario: Light icons on the sign-in and after it

- **WHEN** the app shows the sign-in form and, after a sign-in, the home
- **THEN** the status bar icons are light on both screens

### Requirement: Web page shell

On web, the page SHALL be in Portuguese (`pt-BR`), titled "DistriLux", and its background SHALL be navy until the app draws, so no white page flashes behind the sign-in scene.

#### Scenario: The page document

- **WHEN** the web page is built
- **THEN** its language is `pt-BR`, its title is "DistriLux" and its background is the navy of the sign-in

### Requirement: Motion usage text on iOS

The iOS build MUST declare, in Portuguese, why the app reads the device's motion: "A DistriLux usa o movimento do aparelho para dar profundidade à cena da tela de entrada.".

#### Scenario: The usage text is declared

- **WHEN** the app's configuration is read for the iOS build
- **THEN** the motion usage description is the text above
