import { expect, it } from "vitest";
import {
  categoryGuess,
  classifyFiles,
  readmeEvidence,
  triageRepo,
  type RepoMeta,
} from "../src/repo-triage.js";

const now = new Date("2026-10-21T12:00:00Z");
function meta(overrides: Partial<RepoMeta> = {}): RepoMeta {
  return {
    fullName: "maker/open-arm",
    htmlUrl: "https://github.com/maker/open-arm",
    description: "A 3D printed 6-DOF robot arm",
    homepage: null,
    topics: ["robot-arm"],
    stars: 250,
    forks: 30,
    openIssues: 4,
    pushedAt: "2026-09-30T00:00:00Z",
    archived: false,
    fork: false,
    sourceFullName: null,
    defaultBranch: "main",
    licenseSpdx: "Apache-2.0",
    ...overrides,
  };
}

it("separates printable parts from simulation meshes", () => {
  const files = classifyFiles([
    "hardware/STL/base.stl",
    "hardware/step/arm.STEP",
    "cad/gripper.f3d",
    "description/meshes/base_link.stl",
    "urdf/arm.urdf",
    "mjcf/scene.xml",
    "electronics/board.kicad_pcb",
    "docs/BOM.csv",
    "docs/assembly_guide.pdf",
    "firmware/platformio.ini",
    "src/control.py",
    "LICENSE",
    "hardware/LICENSE.txt",
  ]);
  expect(files).toMatchObject({
    printable: 1,
    step: 1,
    nativeCad: 1,
    meshOnly: 1,
    urdf: 1,
    mjcf: 1,
    pcb: 1,
    bom: 1,
    assembly: 1,
    firmware: 1,
    code: 1,
  });
  expect(files.licenseFiles).toEqual(["LICENSE", "hardware/LICENSE.txt"]);
  // Faze4 ships its printable parts as STL_V2.zip; other archives are not CAD.
  expect(
    classifyFiles(["STL_V2.zip", "cad_files.rar", "Distribution_PCB.zip"])
      .printable,
  ).toBe(2);
});

it("reads hardware licenses, CAD links, media and costs from the README", () => {
  const nc = readmeEvidence(
    "The design (Onshape, STL) is released under CC BY-NC-SA 4.0 https://creativecommons.org/licenses/by-nc-sa/4.0/ for non-commercial use.",
  );
  expect(nc.hardwareLicenseHints).toEqual(["CC-BY-NC-SA"]);
  expect(nc.nonCommercialMention).toBe(true);
  // ElectroPup's README describes Onshape's free plan, not the robot's terms.
  expect(
    readmeEvidence(
      "Parts are modeled using [OnShape](https://www.onshape.com/en/) which provides free web-based full access for non-commercial use.",
    ).nonCommercialMention,
  ).toBe(false);
  expect(
    readmeEvidence("Our Onshape designs are for non-commercial use only.")
      .nonCommercialMention,
  ).toBe(true);
  const attribution = readmeEvidence(
    "Mechanical design is licensed under a [Creative Commons Attribution 4.0 International License](http://creativecommons.org/licenses/by/4.0/).",
  );
  expect(attribution.hardwareLicenseHints).toEqual(["CC-BY"]);
  expect(attribution.nonCommercialMention).toBe(false);
  expect(
    readmeEvidence("Hardware: CERN-OHL-S v2. Firmware: GPL.")
      .hardwareLicenseHints,
  ).toEqual(["CERN-OHL-S"]);
  const links = readmeEvidence(
    "CAD on https://cad.onshape.com/documents/abc and a demo https://x.com/maker/status/123 and https://youtu.be/xyz. The full BOM cost should be under $400!",
  );
  expect(links.cadLinks).toEqual(["https://cad.onshape.com/documents/abc"]);
  expect(links.mediaLinks).toEqual([
    "https://x.com/maker/status/123",
    "https://youtu.be/xyz",
  ]);
  expect(links.bomMention).toBe(true);
  expect(links.costMentions[0]).toContain("$400");
});

it("guesses the category from the name and description first", () => {
  expect(categoryGuess("Open source humanoid robot")).toBe("humanoid");
  expect(categoryGuess("6-DOF robot arm with a gripper")).toBe("arm");
  expect(categoryGuess("Low-cost humanoid hand with 8 servos")).toBe("hand");
  expect(categoryGuess("Parallel gripper")).toBe("hand");
  expect(categoryGuess("rocker-bogie Mars rover")).toBe("rover");
  expect(categoryGuess("Split mechanical keyboard")).toBeNull();
});

it("marks a documented hardware repo eligible and ranks it for research", () => {
  const triage = triageRepo(
    meta(),
    classifyFiles([
      "STL/base.stl",
      "STEP/arm.step",
      "docs/bom.csv",
      "urdf/arm.urdf",
      "src/arm.py",
    ]),
    "# Open arm\nThe assembly guide is below.",
    { signalCount: 2, now },
  );
  expect(triage.decision).toBe("eligible");
  expect(triage.category).toBe("arm");
  expect(triage.parts).toEqual({
    cad: true,
    bom: true,
    pcb: false,
    code: true,
    sim: true,
    guide: true,
  });
  // 24 for 250 stars, 30 for five parts, 12 for recent activity, 4 for a second signal.
  expect(triage.priority).toBe(70);
});

it("rejects software-only and simulation-only robot repositories", () => {
  const software = triageRepo(
    meta({ description: "ROS 2 controller for robot arms" }),
    classifyFiles(["src/controller.cpp", "launch/arm.launch.py"]),
    "A robot arm controller.",
    { now },
  );
  expect(software.decision).toBe("rejected");
  expect(software.reasons).toContain("no_hardware_files");
  const simulation = triageRepo(
    meta({ description: "URDF description of a robot arm" }),
    classifyFiles(["urdf/arm.urdf", "meshes/link1.stl", "meshes/link2.dae"]),
    null,
    { now },
  );
  expect(simulation.decision).toBe("rejected");
  expect(simulation.reasons).toContain("simulation_assets_only");
});

it("watches announced robots and flags unlicensed or non-commercial hardware", () => {
  const announced = triageRepo(
    meta({ description: "Our open-source humanoid robot", licenseSpdx: null }),
    classifyFiles(["README.md"]),
    "CAD files will be released soon.",
    { now },
  );
  expect(announced.decision).toBe("watchlist");
  expect(announced.reasons).toEqual([
    "announced_without_files",
    "no_license_detected",
  ]);
  const nonCommercial = triageRepo(
    meta({ licenseSpdx: "MIT", description: "Low-cost humanoid robot" }),
    classifyFiles(["stl/torso.stl", "docs/bom.csv", "mjcf/scene.xml"]),
    "The design is released under CC BY-NC-SA 4.0.",
    { now },
  );
  expect(nonCommercial.decision).toBe("eligible");
  expect(nonCommercial.category).toBe("humanoid");
  expect(nonCommercial.licenses).toMatchObject({
    repo: "MIT",
    hardwareHints: ["CC-BY-NC-SA"],
    nonCommercial: true,
    unlicensed: false,
  });
  expect(nonCommercial.reasons).toContain("non_commercial_hint");
});

it("rejects curated lists and repositories that are not robots", () => {
  expect(
    triageRepo(
      meta({
        fullName: "someone/awesome-robots",
        description: "A curated list of open-source robots",
      }),
      classifyFiles(["README.md"]),
      null,
      { now },
    ).reasons,
  ).toContain("list_or_collection");
  expect(
    triageRepo(
      meta({
        fullName: "someone/keyboard",
        description: "Split mechanical keyboard",
        topics: ["keyboard"],
      }),
      classifyFiles(["case.stl", "pcb/board.kicad_pcb"]),
      "A 3D printed keyboard.",
      { now },
    ).reasons,
  ).toContain("not_a_robot");
});
