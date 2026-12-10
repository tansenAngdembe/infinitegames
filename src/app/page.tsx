import type { Metadata } from "next";
import { HomeClient } from "@/components/home/HomeClient";
import { buildPageMetadata } from "@/lib/seo";

export const metadata: Metadata = buildPageMetadata({
  title: "PlayGrid – Play Free Games Online | 12 Classic & 3D Browser Games",
  description:
    "Play 12 free online browser games without registration. Enjoy Sky Hopper, Echo Heist, Shadow Puzzle 3D, Snake, 2048, Sudoku, Tic Tac Toe, and more.",
  path: "/",
  keywords: [
    "play free online games",
    "free browser games",
    "free mini games",
    "free puzzle games",
    "online gaming arcade",
  ],
});

export default function HomePage() {
  return <HomeClient />;
}
