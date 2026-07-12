# BizPermit compliance revision notes

This package contains the revised source code based on the system-related items in the compliance matrix.

Implemented system revisions:
- Replaces the top-right mobile number with a **Go to Portal** button.
- Removes the lower **Go to Portal** button in the contact section.
- Uses **present tense** for revised system-facing copy where the change applies.
- Changes account persistence to **session-based browser storage** so closing the tab or browser window clears the active login session.
- Adds session refresh checks and no-store cache handling to reduce the back-button issue after logout.
- Shows **analytics** to both **staff** and **admin** using graph-style dashboard cards.
- Shows the **Citizens Charter** process flow based on the San Juan, La Union application flow.
- Supports **type-based requirements** for new, renewal, transfer, and additional applications.
- Supports **PDF uploads** for requirements based on the application type.
- Shows uploaded requirement files during staff review.
- Shows a **provisional assessment guide** for fees when the exact municipal ordinance copy is unavailable.
- Makes reports downloadable as **CSV** files for easier staff and admin access.

Matrix items intentionally treated as manuscript-only and not forced into the system build:
- Proper manuscript formatting
- Citations
- Research gap wording
- Situation analysis narrative
- Similar-title checking

Packaging notes:
- `node_modules` is excluded to keep the ZIP smaller and more portable.
- `.env` is excluded for safety.
- Run `npm install` before starting the project.

Additional report and analytics updates in this package:
- Adds a **descriptive report summary** section for staff and admin.
- Adds **management summary CSV**, **status breakdown CSV**, **application type CSV**, and **monthly trend CSV** exports.
- Keeps the existing **complete**, **successful**, and **unsuccessful** application CSV exports.
- Moves downloadable CSV actions into a separate **Downloads** page for both staff and admin.
- Upgrades analytics into clearer **bar-graph style cards** for application status, monthly trend, application type mix, and permit health.
- Replaces the requirement upload control with a clearer **Upload PDF** / **Replace PDF** button in the new application form.


## Additional revision for latest request

- Added a separate **Downloads** menu for both **Staff** and **Admin** so CSV exports stay in their own page.
- Kept the **Reports** pages focused on descriptive analytics and graphs.
- Replaced the owner-side **Review Requirements** button with **Upload Documents from my Computer, PC, or Phone**.
- Added a quick upload trigger that opens the next requirement upload slot after the applicant selects the application type.
