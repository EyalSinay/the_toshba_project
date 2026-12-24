import NextAuth from 'next-auth';
import Credentials from 'next-auth/providers/credentials';
import Google from 'next-auth/providers/google';
import { signInWithGoogle, verifyCredentials } from '@/application/user/sign-in';
import { findUserByGoogleId } from '@/db/user-repository';

declare module 'next-auth' {
  interface Session {
    user: {
      id: string;
      email: string;
      name: string;
    };
    provider?: string;
  }
}

declare module '@auth/core/jwt' {
  interface JWT {
    id: string;
    provider?: string;
  }
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  session: { strategy: 'jwt' },
  pages: {
    signIn: '/login',
    error: '/login',
  },
  providers: [
    Credentials({
      name: 'credentials',
      credentials: {
        email: { label: 'Email', type: 'email' },
        password: { label: 'Password', type: 'password' },
      },
      authorize: ({ email, password }) => verifyCredentials(email, password),
    }),
    Google,
  ],
  callbacks: {
    async signIn({ account, profile }) {
      if (account?.provider !== 'google') return true;
      return signInWithGoogle({
        googleId: account.providerAccountId,
        email: profile?.email,
        emailVerified: profile?.email_verified === true,
        name: profile?.name,
      });
    },

    // `account` is present only on the request that signs the user in.
    async jwt({ token, user, account }) {
      if (!account) return token;
      token.provider = account.provider;
      const signedIn =
        account.provider === 'google' ? await findUserByGoogleId(account.providerAccountId) : user;
      if (!signedIn?.id) return null;
      token.id = signedIn.id;
      token.email = signedIn.email;
      token.name = signedIn.name;
      return token;
    },

    async session({ session, token }) {
      return {
        ...session,
        provider: token.provider,
        user: { ...session.user, id: token.id, email: token.email!, name: token.name! },
      };
    },
  },
});
