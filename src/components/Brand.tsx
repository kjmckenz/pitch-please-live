import { Link } from "@tanstack/react-router";

export function Brand() {
  return (
    <Link to="/" className="font-display text-xl font-extrabold tracking-tight">
      Pitch <span className="text-primary">Live</span>
    </Link>
  );
}
