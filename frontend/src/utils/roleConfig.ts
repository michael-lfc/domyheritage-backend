export type ExperienceRole =
  | "guest"
  | "buyer"
  | "user"
  | "agent"
  | "owner"
  | "developer"
  | "landlord"
  | "tenant"
  | "investor";

export const EXPERIENCE_ROLE_KEY =
  "domyheritage_selected_role";

export const BACKEND_ROLE_KEY =
  "domyheritage_role";

/**
 * Maps frontend experience roles to backend roles.
 * Buyer and Guest are represented by "user" in the backend.
 */
export const getBackendRole = (
  experienceRole: string,
): string => {
  const normalizedRole = experienceRole.trim().toLowerCase();

  switch (normalizedRole) {
    case "":
    case "buyer":
    case "guest":
      return "user";

    default:
      return normalizedRole;
  }
};

export const saveSelectedRole = (
  experienceRole: string,
) => {
  const normalizedExperienceRole =
    experienceRole.trim().toLowerCase();

  const backendRole = getBackendRole(
    normalizedExperienceRole,
  );

  localStorage.setItem(
    EXPERIENCE_ROLE_KEY,
    normalizedExperienceRole,
  );

  localStorage.setItem(
    BACKEND_ROLE_KEY,
    backendRole,
  );

  return {
    experienceRole: normalizedExperienceRole,
    backendRole,
  };
};

export const getSelectedExperienceRole =
  (): string | null => {
    return localStorage.getItem(EXPERIENCE_ROLE_KEY);
  };

export const getSelectedBackendRole =
  (): string | null => {
    return localStorage.getItem(BACKEND_ROLE_KEY);
  };

export const clearSelectedRole = () => {
  localStorage.removeItem(EXPERIENCE_ROLE_KEY);
  localStorage.removeItem(BACKEND_ROLE_KEY);
};
