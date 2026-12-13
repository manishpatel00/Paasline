const lineup = [
  ["Indie Nights", "The Humming Tree", "Music", 1, 799, 3, "19:00"],
  ["Bengaluru Tech Summit", "BIEC", "Tech", 4, 1499, 5, "10:00"],
  ["The Comedy Club", "Just BLR", "Comedy", 8, 499, 6, "20:00"],
  ["City Run 10K", "Cubbon Park", "Sports", 11, 599, 8, "06:00"],
  ["The Final Act", "Ranga Shankara", "Theatre", 15, 399, 9, "18:30"],
  ["Soundwave Festival", "Palace Grounds", "Music", 13, 1299, 12, "18:00"],
  ["Film After Dark", "PVR Orion", "Cinema", 5, 349, 14, "21:00"],
  ["Live & Unplugged", "Phoenix Marketcity", "Music", 14, 999, 15, "19:30"],
  ["Summit Trail", "Nandi Hills", "Outdoors", 10, 899, 18, "07:00"],
] as const;
export async function seed(db: import("@prisma/client").PrismaClient) {
  if (await db.event.count()) return;
  const descriptions = [
    "Catch independent Bengaluru bands on an intimate stage. Doors open thirty minutes before the first set.",
    "Join engineers and founders for live product demos and technical talks across three tracks.",
    "A night of stand-up with rotating local comics and a surprise closing act.",
    "Run a 10 km loop with city runners. Meet near the park entrance for a group warm-up.",
    "A family secret comes to light on the last evening of a theatre troupe’s tour.",
    "Catch sunset DJ sets and live electronic acts across two open-air stages at Palace Grounds.",
    "An independent film screening followed by a conversation with the filmmakers.",
    "An acoustic evening of original songs and stories behind the music.",
    "Join a guided morning hike through the hills. Bring water and walking shoes.",
  ];
  await db.event.createMany({
    data: lineup.map(([name, venue, category, image, price, days, time], i) => {
      const day = new Date(Date.now() + days * 86400000)
        .toISOString()
        .slice(0, 10);
      const seats = image === 5 ? 0 : 120;
      return {
        name,
        description: descriptions[i],
        venue: venue + ", Bengaluru",
        category,
        image,
        cents: price * 100,
        date: new Date(day + "T" + time + ":00+05:30"),
        code: "BLR-" + image,
        seats,
        capacity: seats,
      };
    }),
    skipDuplicates: true,
  });
}
