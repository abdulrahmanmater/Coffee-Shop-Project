import { teamMembers } from "../data/team.data.js";

const teamContainer =
    document.getElementById("teamContainer");

function getInitials(name) {
    return String(name)
        .trim()
        .split(/\s+/)
        .slice(0, 2)
        .map((part) => part.charAt(0).toUpperCase())
        .join("");
}

function createTeamImageFallback(member) {
    const fallback =
        document.createElement("div");

    fallback.className =
        "team-card-image team-card-image-fallback";

    fallback.textContent =
        getInitials(member.name);

    fallback.setAttribute("role", "img");
    fallback.setAttribute(
        "aria-label",
        member.name
    );

    return fallback;
}

function createTeamCard(member, columnClass) {
    const column =
        document.createElement("div");

    column.className = columnClass;

    const imageMarkup =
        typeof member.image === "string" &&
        member.image
            ? `
            <img
                src="${member.image}"
                alt="${member.name}"
                class="team-card-image"
            />
            `
            : "";

    column.innerHTML = `
        <article class="team-card">
            ${imageMarkup}

            <div class="team-card-content">
                <p class="team-card-title">
                    ${member.title}
                </p>

                <h3 class="team-card-name">
                    ${member.name}
                </h3>
            </div>
        </article>
    `;

    const article = column.querySelector(".team-card");
    const image = column.querySelector(".team-card-image");

    if (image) {
        image.addEventListener(
            "error",
            () => {
                image.replaceWith(
                    createTeamImageFallback(member)
                );
            },
            { once: true }
        );
    } else if (article) {
        article.insertBefore(
            createTeamImageFallback(member),
            article.firstChild
        );
    }

    return column;
}

function createTeamRow(members, columnClass) {
    const row =
        document.createElement("div");

    row.className =
        "row g-4 justify-content-center mb-4";

    members.forEach((member) => {
        row.appendChild(
            createTeamCard(
                member,
                columnClass
            )
        );
    });

    return row;
}

if (teamContainer) {
    const firstRow =
        teamMembers.slice(0, 3);

    const secondRow =
        teamMembers.slice(3);

    if (firstRow.length) {
        teamContainer.appendChild(
            createTeamRow(
                firstRow,
                "col-12 col-md-4"
            )
        );
    }

    if (secondRow.length) {
        teamContainer.appendChild(
            createTeamRow(
                secondRow,
                "col-12 col-md-4"
            )
        );
    }
}