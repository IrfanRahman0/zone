// The short name for each team, as used on scoreboards.
const special: Record<string, string> = {
  "Aston Villa": "AVL", Brighton: "BHA", "Man City": "MCI", "Man United": "MUN", "Nott'm Forest": "NFO",
};
// Letters only, because the visuals put these straight into their drawings.
export const shortName = (team: string) => special[team] ?? team.replace(/[^A-Za-z]/g, "").slice(0, 3).toUpperCase();
