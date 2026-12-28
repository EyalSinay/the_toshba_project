import NextAuth from 'next-auth';
import Google from 'next-auth/providers/google';
import { signInWithGoogle } from '@/application/user/sign-in';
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
  providers: [Google],
  callbacks: {
    async signIn({ account, profile }) {
      if (account?.provider !== 'google') return false;
      return signInWithGoogle(
        {
          googleId: account.providerAccountId,
          email: profile?.email,
          emailVerified: profile?.email_verified === true,
          name: profile?.name,
        },
        process.env.ADMIN_EMAIL,
      );
    },

    // `account` is present only on the request that signs the user in.
    async jwt({ token, account }) {
      if (!account) return token;
      const user = await findUserByGoogleId(account.providerAccountId);
      if (!user) return null;
      return {
        ...token,
        provider: account.provider,
        id: user.id,
        email: user.email,
        name: user.name,
      };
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
