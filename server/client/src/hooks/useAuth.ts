/**
 * Hook personnalisÃ© pour la gestion de l'authentification
 */

import { useNavigate } from "react-router-dom";
import { useApp } from "../contexts/AppContext.tsx";
import { removeMealDevice } from "./useMealPush.ts";
import { logoutUser } from "../controllers/UsersController.ts";
import { clearStoredSession, emptyUser, hasStoredSession } from "../utils/session.ts";

interface LoginUserData {
  id: string;
  name: string;
  email: string;
  receiveEmail: boolean;
  isAdmin: boolean;
  accessLevel: "writable" | "readonly";
}

export const useAuth = () => {
  const { user, setUser } = useApp();
  const navigate = useNavigate();

  const isAuthenticated = !!user.email && hasStoredSession();

  const login = (userData: LoginUserData): void => {
    setUser({
      id: userData.id,
      name: userData.name,
      email: userData.email,
      receiveEmail: String(userData.receiveEmail),
      isAdmin: String(userData.isAdmin),
      accessLevel: userData.accessLevel,
    });
  };

  const logout = async (askConfirmation = true): Promise<void> => {
    if (askConfirmation && !confirm("Confirmer la dÃ©connexion ?")) {
      return;
    }

    try {
      await removeMealDevice().catch(() => undefined);
      await logoutUser();
    } catch {
      // Nettoyer l’état local même si la session serveur a déjà expiré.
    }

    clearStoredSession();
    setUser(emptyUser());
    navigate("/login");
  };

  return {
    user,
    isAuthenticated,
    login,
    logout,
  };
};
