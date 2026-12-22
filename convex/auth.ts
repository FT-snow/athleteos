import { convexAuth } from "@convex-dev/auth/server";
import { PasswordInAction } from "./passwordProvider";

export const { auth, signIn, signOut, store, isAuthenticated } = convexAuth({
  providers: [PasswordInAction],
});
