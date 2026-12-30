import { clerkMiddleware } from "@clerk/nextjs/server";

export default clerkMiddleware({
  // Report-only: nothing is blocked yet. Problems appear in the browser console.
  // After sign-up, sign-in and Feedback work with no warnings, change this to false.
  contentSecurityPolicy: { reportOnly: true },
});

export const config = {
  matcher: [
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    "/(api|trpc)(.*)",
    // Clerk proxy: needed for production on a .vercel.app domain
    "/__clerk/(.*)",
  ],
};
