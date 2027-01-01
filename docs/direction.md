# Direction

What Aroma is for, what comes first, and the rules new work follows. Agreed with Eric on 25 December 2026.
Read this before designing or building a page. When a decision changes, change it here in the same pull request.

Background and evidence: [user journeys](https://claude.ai/artifact/CRauTxQwDUF6QCDYwP1psV) and
[discovery, home page and statistics](https://claude.ai/artifact/Mt5Fj4CQztAmnt7z1EdA5o) (private to Eric).

## The idea

Aroma is a **directory first**. Someone who knows what they want finds it in seconds. What makes it one of a
kind starts once they have: a perfume is a place you're in, and you move on from it by smell.

> Find a perfume in seconds, feel what it's like, then follow it somewhere new.

- **Directory first, then personal, then community.** The home page becomes yours once you save a perfume.
  Community appears only when there is enough activity for it to feel alive.
- **Never overwhelming.** One perfume on screen at a time, and at most three choices, each with a short reason.
- **Search is always in reach.** Nobody has to explore to get an answer.

## User journeys

"Today" is the live site on 25 December 2026. Update it when a pull request changes it.

### First

| Journey | Today | What good looks like |
| --- | --- | --- |
| Find a perfume whose name I know | Partly | Bottles appear as I type, on any page. Typos are forgiven, and Enter opens the perfume |
| Get the right version (eau de parfum, extrait) | Partly | One perfume with a switch between versions |
| Look one up on my phone, in a shop | Partly | Search is one thumb tap away, with the answer on the first screen |
| Know what it smells like without smelling it | Partly | The whole page takes on the scent: colours, painted notes, movement |
| See how it changes through the day | Partly | "Wear it": move from the first spray to what's left at night |
| Know how long it lasts and how far it carries | Works | Hours on a clock; distance as arm's length or a whole room |
| Find something like one I love | Missing | "Find similar", below |
| Get back in when I forget my password | Missing | Standard and quick |
| Report something wrong | Missing | Point at the wrong note or image and send |
| Use Aroma in my language and currency | Missing | English and Spanish; euros, pounds and dollars |

### By launch

| Journey | Today |
| --- | --- |
| Arrive from Google or a friend's link | Works |
| Browse a house | Works |
| Ask for a perfume that isn't here | Missing |
| Know when to wear it | Works |
| See what other people think | Partly |
| Learn about a note I don't know | Works |
| Start from a note or accord | Works |
| Combine notes, or leave one out | Partly |
| Know where to start as a beginner | Missing |
| Choose between two or three | Missing |
| Keep a list to try | Missing |
| Know roughly what it costs | Works |
| Add the bottles I own | Works |
| See my taste and what's missing | Partly |
| Remember what I thought of a scent | Missing |
| Say which scent is me | Works |
| Share a perfume | Partly |
| Show my shelf to others | Missing |
| Sign up without losing my place | Works |

### Later

Identify a bottle from a photo · describe a feeling or a memory · wander without a goal ("Blind") · follow a
perfumer's work · see what's new · find a cheaper one like it · buy it in my country · choose a gift · choose what
to wear today · follow people with my taste.

## Home page

| Visitor | First screen | Below it |
| --- | --- | --- |
| New | One perfume filling the screen, and search | Three things: start by feel, one finding from the data, one perfume few people know |
| Has saved a perfume | Their signature scent's colours, and search | One suggestion for their shelf, and their list to try |
| Follows people (later) | The same | What those people wore or wrote about this week |

The lists of all accords and houses move from the home page to search.

## The perfume page and "Find similar"

These are two separate journeys. The map is at `/perfume/<slug>/similar`;
its rules are in `src/lib/catalog/similar.ts` and its page in `src/components/similar`.

1. Someone opens a perfume and reads what it smells like, from its card (below), with its accords and notes.
   Pressing a note opens the list of perfumes with that note.
   Notes go by their plain ingredient ("Benzoin"), with one page each. The exact one ("Sumatran benzoin") shows on hover.
   Rare synthetics do the same: Habanolide shows as Musk. Ambroxan, Cashmeran and Iso E Super keep their names. The rules are in `src/lib/catalog/ingredients.ts`.
2. They press "Find similar perfumes" and get one map. Their perfume stays in place, and labelled branches lead to a
   list that scrolls. Each branch says how its perfumes differ: "Sweeter", "More for the office", "A twist of rose".
3. Opening one goes to its own perfume page, where they can look for similar perfumes again.

Rules for the map:

1. One map, with no chain and no questions first. People don't know how the first suggestion smells, so stacking more
   suggestions on it doesn't help, and they rarely know which note they like.
2. Close beats complete. At most six branches: up to three perfumes in "Closest" and one or two in the
   others. A branch with nothing close enough is left out, and a perfume appears once.
3. Bottles stand on the page without a coloured card, in the same columns in every row, centred on the branch label.
   Each shows how alike it is, such as "62% alike".
4. Hovering a perfume shows the comparison: the percentage, one line in words ("Woodier. Fades sooner."), a bar per
   accord with a mark for the first perfume, and three key notes people are likely to recognise. On a phone, the first
   tap shows it with a button to open the perfume. Full note lists stay on the perfume page.

Motion on the map says something each time: lines grow from the bottle to each branch as it scrolls into view, then
the bottles arrive along them. On hover, a spark runs along the line, the others step back, and the accord bars move from
the first perfume's level to the new one. People who ask their device for less motion see it all at once.

How the branches are chosen:

- **Alike** is a score out of 100, always the same in both directions: 60 for the accords the two overlap on, 25 for
  shared notes, where a rare note counts more than a common one, and 15 for how they last and carry.
- A suggestion needs a score of 45 or more, its notes, and a bottle image. Any perfume with accords can be the one
  people start from. The higher score always comes first, and house doesn't change the order. Until 29 December 2026 it
  also needed a grade of 7.6, which kept out every perfume without one, such as all of Penhaligon's.
- "Closest" holds the highest scores overall. The rest of a branch must be within 8 points of its first.
- **A twist of...** needs a score of at least 55, plus a common note the first perfume doesn't list. It is left out when
  we don't have the first perfume's notes.
- When nothing reaches 45, the map says so and shows the nearest two.
- Tried on the 789 perfumes on the site on 29 December 2026: the best match is typically 65, 647 get all six branches,
  none is left with only the nearest two, and 780 are suggested somewhere.
- A perfume whose notes we don't have can still be compared, but loses up to 25 points, so its percentages read low.
- The first version compared only the direction of the accords and mixed ratings into the order. Tobacco Honey and
  Myrrh & Tonka scored 88 both ways, but one was listed as the closest match and the other wasn't. They now score 61.
- **Sweeter, less sweet, fresher, warmer, woodier, more floral, smokier, fruitier and softer** compare accord strength.
- **Lasts longer** compares the longevity ratings.
- **More for the office** and **more for the evening** are our own estimate: lighter, cleaner accords that stay close, or
  richer ones that carry. We have no data on where people wear a perfume, so this needs checking with real visitors.
- Popularity and price don't count, and it doesn't learn from visitors yet.
- Accord strength comes from the order of a perfume's accords, not from a measurement, so small differences mean little.

Beginners start with three choices between two atmospheres, then get one perfume. The scent
map and the globe stay for people who want to see everything.

Only 2,030 of the 2,919 perfumes have notes, and about half of the pages checked split them into top, heart and
base. Features that need notes or tiers need an answer for the rest.

Asked for by Eric on 29 December 2026: **a perfume page shows a pyramid, not a loose list.** A published one always wins. When we
find none, each note goes in the tier it usually has. The page doesn't say so (Eric, 1 January 2027). Tested on 1,571 published pyramids, that puts 78% of
notes in the right tier and 2% at the opposite end. A list that would fill only one tier stays a list.

## Grades

Decided by Eric on 29 December 2026: **no grades on the site for now**, to be rethought later. The ones we have are
averages from one other community. 8 in 10 fall between 7.2 and 8.3, so they hardly tell perfumes apart, and 293 of the
789 have none. They stay in the database, unshown and unused. How long a perfume lasts and carries is still shown, and
the number of voters still sorts "Best known".

## The perfume page's card

Agreed with Eric on 1 January 2027. The page is **between an editorial journal and a directory**: it talks to you about the perfume, and you can
still find the facts at a glance. Each one rests on research, so it doesn't read like a template.

- **A perfume nobody has researched yet is hidden** everywhere on the site. Someone who owns one keeps it on their shelf.
- Every page is built from the same card (`src/lib/catalog/cards.ts`). **Needed for any page:** name, house, strength, bottle picture, notes in a pyramid, accords,
  seasons, time of day, lean, how common it is, a price, and three similar perfumes with how each differs.
- **Also for a full page:** a tagline, what the top, heart and base are like, how long it lasts and how loud it is, why it leans that way, what people like, what puts
  them off, a story of three or four short paragraphs, one section only this perfume has, and at least two people read, a critic among them. With less,
  the story is two paragraphs at most, and the page says when no critic has reviewed it.
- **Only if we find it:** the year, the perfumer, and where reviewers disagree. Nothing is guessed: what we don't know isn't said.
- **Plain words.** No jokes, no forced images, nothing about a perfume as if it were a person. The tagline says what it smells of.
- Reviews are summed up in our own words and linked. We never say we smelled it.
- The lean is said in words. Pointing at them shows it on a scale from feminine to masculine.
- "On your shelf" only says what follows from the accords and notes of what the person owns.

Season, time of day and lean come from what reviewers say first, and from the accords (`src/lib/catalog/wear.mjs`) when they don't. The price is one real bottle's, tax included,
with the year we saw it. None of them uses grades or votes. Said as an opinion: "We'd wear it in autumn and winter, for evenings out." No scores: they look like votes.
"Best known" still sorts by the number of voters, and by our popularity estimate when there are none.

## Statistics

Mass appeal, hidden gem and winning note need grades, so they wait for that decision.

Visitors see one finding at a time, with a page of charts behind it. Eric gets a private Trends tab in `/dev`.

| Measure | Definition | Data |
| --- | --- | --- |
| Mass appeal | At least 2,500 ratings and a score of 8 or more | On hold, needs grades |
| Hidden gem | 100 to 499 ratings and a score of 8.4 or more | On hold, needs grades |
| Winning note | Score against other perfumes from the same house and period | On hold, needs grades |
| Taste shift | Share of new releases by accord or note, by launch year | Ready |
| Rising this week | Growth in views, searches and saves | Being recorded, see below |
| Unmet demand | Searches that find nothing | Being recorded, see below |
| Divisive | People love it or hate it | Needs our own ratings: we only have averages |

Say what a number covers: the catalogue is 16 houses, not the market, and a note scoring well doesn't prove the
note is why.

### Usage counts

`usage_daily` holds one row per day, event and subject: how often a perfume was viewed, a search was made (and
whether it found anything), and a perfume was added to a collection. It holds nothing about who did it: no account,
IP address, cookie or device. Searches that look like they contain an email address or a long number aren't kept.

## Public profiles

Decided by Eric on 27 December 2026: when public profiles are built, they are **public by default**. Until then the
database keeps profiles and collections private to their owner.

- Choosing a username is the step that makes a profile public. It says plainly what others will see, with a switch to
  stay private beside it. Nobody becomes public without passing through it, and that includes accounts opened before then.
- A name from Google is never copied into a profile. People type the name they want shown.
- To check with the lawyer: EU law (GDPR, article 25) doesn't let personal data reach everyone by default without the
  person doing something. The username step is meant to be that something. Under-18s may need to start private.

## Privacy and legal

The privacy policy, terms and legal notice are written as drafts, in English and Spanish (`src/content/legal`). A lawyer should check them before the public launch.

- **Privacy policy:** needed now, because the site stores emails, profiles and collections. It also describes the usage counts.
- **Account deletion:** people must be able to have their data erased.
- **Terms of use:** before launch, and before any reviews or public shelves.
- **Legal notice (aviso legal):** before Aroma earns anything, including from referral links.
- **Cookies:** only technical ones today, so no banner. Adding any other kind changes that.

## Still open

- **Rights to the bottle photos and the scraped catalogue data**, to be checked with the same lawyer.
- **Whether we may publish rankings from the Parfumo scores.** They are a snapshot from December 2026 of another
  site's community. Don't publish rankings from them until this is settled.
