import { ConvexCredentials } from "@convex-dev/auth/providers/ConvexCredentials";
import { createAccount, retrieveAccount } from "@convex-dev/auth/server";
import type { GenericId } from "convex/values";
import { internal } from "./_generated/api";

/**
 * Email and password sign-in that runs Scrypt in a Node action.
 *
 * The library's Password provider hashes inside a mutation, where Scrypt can
 * exceed Convex's 1 second limit. Here the mutation only compares the stored
 * hash with a hash the action has already proven. It still counts failed
 * attempts, so sign-in stays rate limited.
 */
export const PasswordInAction = ConvexCredentials({
  id: "password",
  authorize: async (params, ctx): Promise<{ userId: GenericId<"users"> }> => {
    const { email, password, flow } = params;
    if (typeof email !== "string" || !email || typeof password !== "string") {
      throw new Error("Invalid credentials");
    }

    if (flow === "signUp") {
      if (password.length < 8) throw new Error("Invalid password");
      const secret: string = await ctx.runAction(internal.passwordHash.hash, { password });
      const { user } = await createAccount(ctx, {
        provider: "password",
        account: { id: email, secret },
        profile: { email },
      });
      return { userId: user._id };
    }

    if (flow === "signIn") {
      const { account } = await retrieveAccount(ctx, { provider: "password", account: { id: email } });
      const storedHash = typeof account.secret === "string" ? account.secret : "";
      const matches: boolean = storedHash !== "" && (await ctx.runAction(internal.passwordHash.verify, { password, hash: storedHash }));
      const { user } = await retrieveAccount(ctx, {
        provider: "password",
        account: { id: email, secret: matches ? storedHash : "" },
      });
      return { userId: user._id };
    }

    throw new Error("Invalid flow");
  },
  crypto: {
    hashSecret: async (hash) => hash,
    verifySecret: async (hash, storedHash) => hash !== "" && hash === storedHash,
  },
});
