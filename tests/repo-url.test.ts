import { expect, it } from "vitest";
import { candidateKey, githubRepoFromUrl } from "../src/repo-url.js";

it("normalizes repository URLs to a lower-case owner/name", () => {
  expect(githubRepoFromUrl("https://github.com/TheRobotStudio/SO-ARM100")).toBe(
    "therobotstudio/so-arm100",
  );
  expect(
    githubRepoFromUrl(
      "https://www.github.com/apirrone/Open_Duck_Mini/tree/v2/docs",
    ),
  ).toBe("apirrone/open_duck_mini");
  expect(
    githubRepoFromUrl("https://github.com/nasa-jpl/open-source-rover.git"),
  ).toBe("nasa-jpl/open-source-rover");
  expect(
    githubRepoFromUrl(
      "https://raw.githubusercontent.com/hshi74/toddlerbot/main/README.md",
    ),
  ).toBe("hshi74/toddlerbot");
  expect(
    githubRepoFromUrl("http://github.com/pollen-robotics/AmazingHand/issues/3"),
  ).toBe("pollen-robotics/amazinghand");
  expect(candidateKey("Pollen-Robotics/AmazingHand")).toBe(
    "gh:pollen-robotics/amazinghand",
  );
});

it("rejects site pages, attachments, profiles and other hosts", () => {
  for (const url of [
    "https://github.com/topics/robot-arm",
    "https://github.com/orgs/huggingface/repositories",
    "https://github.com/user-attachments/assets/2a407765-70ad-48dd-8a5d-488f82503716",
    "https://github.com/pollen-robotics",
    "https://toddlerbot.github.io/",
    "https://gitlab.com/owner/robot",
    "ftp://github.com/owner/robot",
    "https://github.com/owner/..",
    "not a url",
  ])
    expect(githubRepoFromUrl(url), url).toBeNull();
});
