# Closed beta plan

Source: D-P21, WP-18, issue #663. Status: **plan, not started.**

## Goal

Find out if a student who does not know us can sign up, finish a ticket, understand the feedback and pay, without help from the team. We want to find the problems while only a few people see them.

## Who we invite

10 to 15 people. A good mix:

| Group | How many | Why |
|---|---|---|
| Students who know a little React | 4 to 5 | The most common track |
| Students who know a little Node.js / Express | 3 to 4 | Tests the second track |
| Students who know a little Django | 2 to 3 | Tests the third track |
| People who never opened a pull request | at least 4 of all of these | They show us if the explanations work |

Every person needs a GitHub account, a computer, and about 3 hours in two weeks. They must be 18 or older. Do not invite only friends: friends are too polite.

Keep the list of names in the private folder.

## Before we send the invitations

- [ ] The [release day checklist](../launch-readiness.md) is done, or each open point has an owner
- [ ] One person of the team went through the whole way on the real site: sign up, verify email, connect GitHub, ticket, two reviews, payment, certificate
- [ ] The landing page says only things that are true (see below)
- [ ] A lawyer checked the legal pages, or the team decided in writing to start the beta without that
- [ ] One person answers questions each day. Name: ____________
- [ ] We know who checks payments by hand each day. Name: ____________

## Limits to know

These are limits of the free plans that we use now (D-46). They are fine for 15 people, but look at them.

| Limit | What the user sees | What we do |
|---|---|---|
| The free server sleeps | The first page after a pause is slow | Say it in the invitation. Decide after the beta if we pay for hosting |
| Emails per day | A verification email can be missing | Invite in two groups, not all on one day |
| Verify.ET checks per month | A payment waits for a person | Check the payment list in the admin pages each day |

## Two weeks

| Day | What happens |
|---|---|
| 1 | Invite the first 5 people |
| 2 to 3 | Watch, answer, fix what blocks people |
| 4 | Invite the rest, if nothing blocks the first group |
| 5 to 10 | People work on tickets. The research sessions happen now ([user-research.md](user-research.md)) |
| 11 | Send the closing questions |
| 12 to 14 | Team meeting: count, decide, write down |

## How people talk to us

1. **The feedback button** in the app. The message arrives in the admin pages, with the name of the page.
2. **One group chat** for quick questions. Tool: ____________
3. **Email** for payment questions and private things.

Each problem that somebody reports becomes a GitHub issue, without the name of the person.

## What success means

We agree on these numbers **before** the beta. The team can change them now, but not after we see the results. The admin overview shows the first five.

| Question | Goal | Result |
|---|---|---|
| Of the people who signed up, how many verified their email? | 90% | |
| How many of them connected GitHub? | 80% | |
| How many of them got their first ticket? | 80% | |
| How many of them finished the first ticket? | 60% | |
| How many payments did we have to check by hand? | less than 1 of 4 | |
| How many people needed help from the team to finish the first ticket? | less than 1 of 3 | |
| Open bugs that stop a user | 0 | |

With 15 people, one person is about 7%. The numbers show a direction. They do not prove anything, and we do not use them in advertising.

## Closing questions

1. What did you want to do on WorkSim? Did it work?
2. Where did you stop or get lost?
3. Was the feedback on your code useful? Give one example.
4. Did the first review and the second review make sense to you?
5. What do you think about 450 ETB for 30 days?
6. Would you tell a friend about it? Why, or why not?

## The decision after the beta

| Result | Decision |
|---|---|
| All goals reached, no blocking bug | Open for everyone. Start the [promotion plan](promotion-plan.md) |
| One or two goals missed | Fix, then invite 5 new people |
| Many goals missed, or a problem with payments or private data | Stop. Fix. Run the beta again |

Decision: ____________ Date: ____________

## What the landing page may say

| We may say | Because |
|---|---|
| Tickets, pull requests and reviews in your own GitHub repository | The product does it |
| React, Node.js / Express and Django tracks | The product has them |
| 3 free tickets, then 450 ETB for 30 days | It is the setting of the product. It must be equal to `PASS_PRICE_ETB` |
| The first review is feedback only, the second one gives the score | The product does it |
| **We may not say** | |
| Numbers of users, companies or jobs | We have no proof |
| "2nd place out of 76 projects" | Not before the official link is here (Q-24) |
| Words of a person | Not before written permission (Q-23, A-104) |
| "Certified", "accredited", "get hired" | It is not true |

## Text of the invitation

> Hi! We are building WorkSim. It is a place to practice the work of a software developer: you get a ticket, write the code in your own GitHub repository, open a pull request, and get feedback from an AI reviewer.
>
> We are looking for 10 to 15 people who try it for two weeks before we open it. You need a GitHub account, a computer, and about 3 hours. The first 3 tickets are free, and you do not have to pay anything.
>
> It is a test, so some things can break, and the first page can load slowly. Tell us everything that annoys you. That is what helps us most.
>
> Do you want to try it? Then answer this message, and we send you the link.
