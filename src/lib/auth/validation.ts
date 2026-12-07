export type AuthCredentials = {
  email: string;
  password: string;
};

export type SignUpInput = AuthCredentials & {
  displayName: string | null;
};

export type ValidationResult<T> =
  | { success: true; value: T }
  | { success: false; message: string };

function readString(formData: FormData, key: string): string | null {
  const value = formData.get(key);
  return typeof value === "string" ? value : null;
}

function readEmailAndPassword(
  formData: FormData,
): ValidationResult<AuthCredentials> {
  const email = readString(formData, "email")?.trim().toLowerCase();
  const password = readString(formData, "password");

  if (
    !email ||
    email.length > 320 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
  ) {
    return { success: false, message: "Enter a valid email address." };
  }

  if (!password || password.length > 1024) {
    return { success: false, message: "Enter a valid password." };
  }

  return { success: true, value: { email, password } };
}

export function validateSignIn(
  formData: FormData,
): ValidationResult<AuthCredentials> {
  return readEmailAndPassword(formData);
}

export function validateSignUp(
  formData: FormData,
): ValidationResult<SignUpInput> {
  const credentials = readEmailAndPassword(formData);
  if (!credentials.success) return credentials;

  if (credentials.value.password.length < 12) {
    return {
      success: false,
      message: "Use a password with at least 12 characters.",
    };
  }

  const rawName = readString(formData, "displayName");
  const displayName = rawName?.trim() || null;

  if (displayName && displayName.length > 80) {
    return {
      success: false,
      message: "Display name must be 80 characters or fewer.",
    };
  }

  return {
    success: true,
    value: { ...credentials.value, displayName },
  };
}
