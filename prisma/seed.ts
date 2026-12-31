import "dotenv/config";
import type { EventStatus } from "../src/lib/event-policy";
import { slugify } from "../src/lib/slug";
import { DEFAULT_TIMEZONE, utcToZonedInput, zonedTimeToUtc } from "../src/lib/time";
import { IMAGE_RULES, type EventTypeValue } from "../src/lib/validation";
import { db } from "../src/server/db";
import { hashPassword } from "../src/server/password";
import { storage } from "../src/server/storage";
import { drawArt } from "./seed-art";

/** Local test accounts. Also listed in the README. */
const ACCOUNTS = {
  admin: {
    name: "Asha Menon",
    email: "admin@example.com",
    password: "admin-local-only",
    role: "admin",
  },
  member: {
    name: "Rohan Iyer",
    email: "member@example.com",
    password: "member-local-only",
    role: "member",
  },
  otherMember: {
    name: "Leena Thomas",
    email: "member2@example.com",
    password: "member2-local-only",
    role: "member",
  },
} as const;

type Sample = {
  title: string;
  summary: string;
  description: string;
  type: EventTypeValue;
  city: string;
  venue: string;
  /** Days from today, so there are always upcoming and past events. */
  day: number;
  from: string;
  to: string;
  days?: number;
  timezone?: string;
  capacity?: number;
  registered?: number;
  owner?: keyof typeof ACCOUNTS;
  status?: EventStatus;
  reason?: string;
};

const SAMPLES: Sample[] = [
  {
    title: "Screen Printing for Beginners",
    summary: "Cut a stencil, mix ink and pull your own two-colour print.",
    description:
      "You will design a simple two-layer image, cut the stencils by hand and print it on paper and on a cotton tote.\n\nInk, screens and paper are provided. Wear something you do not mind staining.",
    type: "workshop",
    city: "Bengaluru",
    venue: "Studio 4, 12th Main, Indiranagar",
    day: 5,
    from: "10:00",
    to: "13:30",
    capacity: 16,
    registered: 13,
  },
  {
    title: "Reading a Balance Sheet",
    summary: "What each line means, using three published annual reports.",
    description:
      "A one-hour walk through assets, liabilities and equity for people who have never studied accounting.\n\nWe look at three annual reports side by side and finish with twenty minutes of questions.",
    type: "webinar",
    city: "Online",
    venue: "Zoom",
    day: 8,
    from: "18:30",
    to: "19:30",
    registered: 9,
  },
  {
    title: "Backend Bootcamp: APIs and Databases",
    summary: "Five days building one service from schema to deployment.",
    description:
      "Day 1: data modelling and SQL.\nDay 2: designing the API.\nDay 3: authentication and permissions.\nDay 4: testing.\nDay 5: deployment and review.\n\nYou should already be comfortable in one programming language. Bring a laptop.",
    type: "bootcamp",
    city: "Pune",
    venue: "Third floor, Senapati Bapat Road",
    day: 12,
    from: "09:30",
    to: "17:30",
    days: 5,
    capacity: 30,
    registered: 11,
  },
  {
    title: "Sourdough from Starter to Loaf",
    summary: "Mix, shape and bake a loaf, then take a live starter home.",
    description:
      "We work with a dough that was started the day before, so you see every stage in one morning.\n\nBring an apron and a jar with a lid. The kitchen handles wheat, nuts and dairy.",
    type: "workshop",
    city: "Mumbai",
    venue: "Community Kitchen, Hill Road, Bandra West",
    day: 14,
    from: "08:00",
    to: "12:00",
    capacity: 6,
    registered: 6,
  },
  {
    title: "Street Photography Walk",
    summary: "Three hours around the old city with a working photographer.",
    description:
      "We start at sunrise, walk about four kilometres and stop often. Halfway through we sit down for chai and look at each other's frames.\n\nAny camera works, including a phone.",
    type: "workshop",
    city: "Delhi",
    venue: "Chawri Bazar Metro Station, Gate 3",
    day: 19,
    from: "06:30",
    to: "09:30",
    capacity: 12,
    registered: 4,
    owner: "member",
  },
  {
    title: "Accessible Forms on the Web",
    summary: "Labels, errors and focus, tested live with a screen reader.",
    description:
      "We take one badly built checkout form and repair it step by step, listening to it in a screen reader after each change.\n\nFor developers and designers who know basic HTML.",
    type: "webinar",
    city: "Online",
    venue: "Google Meet",
    day: 23,
    from: "17:00",
    to: "18:15",
    timezone: "Europe/London",
    capacity: 200,
    registered: 14,
  },
  {
    title: "Data Analysis Bootcamp",
    summary: "Three days with spreadsheets, SQL and one messy real dataset.",
    description:
      "You clean the data on day one, query it on day two and present what you found on day three.\n\nNo programming experience needed. Bring a laptop with 8 GB of memory or more.",
    type: "bootcamp",
    city: "Hyderabad",
    venue: "Block B, Madhapur Main Road",
    day: 33,
    from: "10:00",
    to: "17:00",
    days: 3,
    capacity: 24,
    registered: 7,
  },
  {
    title: "Bicycle Repair Basics",
    summary: "Fix a puncture, set the brakes and tune the gears yourself.",
    description:
      "Bring your own bicycle. We work in pairs on repair stands and every group gets a full set of tools.\n\nExpect greasy hands.",
    type: "workshop",
    city: "Chennai",
    venue: "Workshop shed, Besant Nagar 2nd Avenue",
    day: 40,
    from: "16:00",
    to: "19:00",
    capacity: 10,
    registered: 3,
  },
  {
    title: "Writing a Grant Application",
    summary: "How reviewers score proposals, with two examples taken apart.",
    description:
      "A session for small non-profits and independent researchers. We compare one funded and one rejected proposal, then rewrite a weak summary together.",
    type: "webinar",
    city: "Online",
    venue: "Zoom",
    day: 47,
    from: "15:00",
    to: "16:30",
    registered: 5,
  },
  {
    title: "Mobile Repair Bootcamp",
    summary: "Four days of diagnosis, soldering and screen replacement.",
    description:
      "Each participant gets a bench, a practice board and two broken phones to bring back to life.\n\nAll parts and tools are included. Minimum age 16.",
    type: "bootcamp",
    city: "Bengaluru",
    venue: "Unit 9, Peenya Industrial Area",
    day: 61,
    from: "09:00",
    to: "16:00",
    days: 4,
    capacity: 18,
    registered: 2,
  },
  // Past
  {
    title: "Terrace Gardening in Small Spaces",
    summary: "Soil, drainage and what grows well in ten pots.",
    description:
      "We built a small kitchen garden from scratch and talked through watering, sunlight and pests.\n\nEveryone left with three seedlings.",
    type: "workshop",
    city: "Chennai",
    venue: "Community Garden, Adyar",
    day: -9,
    from: "07:30",
    to: "10:00",
    capacity: 20,
    registered: 17,
  },
  {
    title: "Python Bootcamp for Teachers",
    summary: "Three days of classroom-ready exercises, no experience needed.",
    description:
      "Teachers from secondary schools wrote their first programs and planned a six-week course for their own students.",
    type: "bootcamp",
    city: "Pune",
    venue: "Third floor, Senapati Bapat Road",
    day: -24,
    from: "10:00",
    to: "16:00",
    days: 3,
    capacity: 25,
    registered: 16,
  },
  {
    title: "Home Loans Explained",
    summary: "Interest types, prepayment and the clauses to read twice.",
    description:
      "An hour on how lenders calculate what you owe, followed by questions from people about to sign.",
    type: "webinar",
    city: "Online",
    venue: "Zoom",
    day: -38,
    from: "19:00",
    to: "20:00",
    registered: 12,
  },
  {
    title: "Block Printing on Cotton",
    summary: "Hand-carved blocks, natural dyes and one finished scarf.",
    description:
      "Participants printed a full-length scarf with traditional wooden blocks, then learned how the dye is fixed and washed.",
    type: "workshop",
    city: "Delhi",
    venue: "Craft Centre, Hauz Khas Village",
    day: -52,
    from: "11:00",
    to: "15:00",
    capacity: 14,
    registered: 14,
    owner: "member",
  },
  // Not public
  {
    title: "Fermentation at Home",
    summary: "Kanji, kimchi and kombucha, and how to keep all three safe.",
    description:
      "A hands-on afternoon with three ferments. You take home a jar of each and a one-page guide to temperatures and timing.",
    type: "workshop",
    city: "Mumbai",
    venue: "Community Kitchen, Hill Road, Bandra West",
    day: 28,
    from: "14:00",
    to: "17:00",
    capacity: 12,
    owner: "member",
    status: "pending_review",
  },
  {
    title: "Intro to Community Radio",
    summary: "Record, edit and broadcast a ten-minute programme.",
    description:
      "Two trainers from a campus station take you from script to finished programme. Recorders and headphones are provided.",
    type: "bootcamp",
    city: "Hyderabad",
    venue: "Campus Radio Studio, Gachibowli",
    day: 37,
    from: "10:00",
    to: "17:00",
    days: 2,
    capacity: 15,
    owner: "otherMember",
    status: "pending_review",
  },
  {
    title: "Weekend Pottery",
    summary: "Two hours at the wheel for complete beginners.",
    description:
      "Learn to centre the clay and throw a small bowl. Pieces are fired and ready to collect two weeks later.",
    type: "workshop",
    city: "Bengaluru",
    venue: "To be confirmed",
    day: 30,
    from: "11:00",
    to: "13:00",
    capacity: 8,
    owner: "member",
    status: "rejected",
    reason:
      "The venue is still to be confirmed. Add the full address and resubmit.",
  },
  {
    title: "Letterpress Open Day",
    summary: "Set your name in metal type and print it.",
    description:
      "Draft for the spring programme. Three presses will be running and visitors can print one card each.",
    type: "workshop",
    city: "Mumbai",
    venue: "Print House, Fort",
    day: 75,
    from: "11:00",
    to: "17:00",
    status: "draft",
  },
];

const ATTENDEES = [
  "Meera Nair", "Arjun Rao", "Fatima Sheikh", "Dev Patel", "Kavya Reddy",
  "Imran Qureshi", "Nisha Gupta", "Joseph Mathew", "Tara Singh", "Vikram Joshi",
  "Ananya Das", "Sameer Kulkarni", "Priya Pillai", "Rahul Bose", "Zoya Khan",
  "Karthik Subramanian", "Ishita Roy",
];

function localTime(dayOffset: number, time: string, timezone: string): Date {
  const date = new Date(Date.now() + dayOffset * 86_400_000);
  const day = utcToZonedInput(date, timezone).slice(0, 10);
  const instant = zonedTimeToUtc(`${day}T${time}`, timezone);
  if (!instant) throw new Error(`No such time: ${day} ${time} ${timezone}`);
  return instant;
}

async function seedAccounts() {
  const ids = {} as Record<keyof typeof ACCOUNTS, string>;
  for (const [key, account] of Object.entries(ACCOUNTS)) {
    const { password, ...fields } = account;
    const data = { ...fields, passwordHash: await hashPassword(password) };
    const user = await db.user.upsert({
      where: { email: account.email },
      create: data,
      update: data,
    });
    ids[key as keyof typeof ACCOUNTS] = user.id;
  }
  return ids;
}

async function seedEvent(sample: Sample, index: number, ownerId: string) {
  const timezone = sample.timezone ?? DEFAULT_TIMEZONE;
  const status = sample.status ?? "published";
  const registered = sample.registered ?? 0;
  const startsAt = localTime(sample.day, sample.from, timezone);
  const endsAt = localTime(
    sample.day + (sample.days ?? 1) - 1,
    sample.to,
    timezone,
  );
  const listedAt = new Date(
    Math.min(Date.now(), startsAt.getTime()) - (20 + index) * 86_400_000,
  );
  const save = async (kind: "banner" | "thumbnail") => {
    const { width, height } = IMAGE_RULES[kind];
    return storage.save(await drawArt(sample.type, index, width, height));
  };

  await db.event.create({
    data: {
      slug: slugify(sample.title),
      title: sample.title,
      summary: sample.summary,
      description: sample.description,
      type: sample.type,
      city: sample.city,
      venue: sample.venue,
      startsAt,
      endsAt,
      timezone,
      capacity: sample.capacity ?? null,
      registeredCount: registered,
      bannerKey: await save("banner"),
      thumbnailKey: await save("thumbnail"),
      status,
      rejectionReason: sample.reason,
      submittedAt: sample.owner && status !== "draft" ? listedAt : null,
      publishedAt: status === "published" ? listedAt : null,
      createdAt: listedAt,
      ownerId,
      registrations: {
        create: ATTENDEES.slice(0, registered).map((name, i) => ({
          name,
          email: `${name.toLowerCase().replace(/ /g, ".")}@example.com`,
          phone: `+9198000${String(10_000 + index * 100 + i)}`,
          createdAt: new Date(listedAt.getTime() + (i + 1) * 3_600_000 * 7),
        })),
      },
    },
  });
}

async function main() {
  if (process.env.NODE_ENV === "production") {
    throw new Error("The seed creates accounts with public passwords. Do not run it in production.");
  }
  const owners = await seedAccounts();
  if ((await db.event.count()) > 0) {
    console.log("Accounts refreshed. Events already exist, so none were added.");
    return;
  }
  for (const [index, sample] of SAMPLES.entries()) {
    await seedEvent(sample, index, owners[sample.owner ?? "admin"]);
  }
  console.log(
    `Added ${Object.keys(ACCOUNTS).length} accounts and ${SAMPLES.length} events. Sign-in details are in the README.`,
  );
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
