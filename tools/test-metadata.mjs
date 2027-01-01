import assert from "node:assert/strict";
import test from "node:test";
import { generator, packAvatar, projectSource, readAvatar } from "../src/avatar.js";

const licenseUrl = "https://vrm.dev/licenses/1.0/";
const minimal = {
  name: "Orange",
  authors: ["Unknown artist"],
  licenseUrl,
  thumbnailImage: 0,
};
const original = {
  ...minimal,
  authors: ["Old Studio", "Previous artist"],
  contactInformation: "old@example.invalid",
  copyrightInformation: "Prior export",
  references: ["source"],
  allowRedistribution: false,
  avatarPermission: "onlyAuthor",
  creditNotation: "required",
  commercialUsage: "personalNonProfit",
  modification: "prohibited",
};
const doc = {
  asset: { version: "2.0" },
  buffers: [{ byteLength: 4 }],
  extensions: {
    VRMC_vrm: {
      specVersion: "1.0",
      meta: original,
      humanoid: { humanBones: {} },
    },
    VRMC_springBone: { specVersion: "1.0" },
  },
};
const payload = Uint8Array.of(0, 14, 255, 2);

test("VRM output preserves the license, full credit, usage permissions and rig", () => {
  const copy = structuredClone(doc);
  const result = readAvatar(packAvatar(copy, [payload], payload.length));
  assert.deepEqual(copy, doc);
  assert.deepEqual(result.doc.extensions.VRMC_vrm.meta, original);
  assert.equal(result.doc.asset.generator, generator);
  assert.deepEqual(result.doc, { ...doc, asset: {...doc.asset, generator} });
  assert.deepEqual(result.binary, payload);
});

function rawAvatar(input) {
  const json = Buffer.from(JSON.stringify(input));
  const length = Math.ceil(json.length / 4) * 4;
  const bytes = Buffer.alloc(length + 28 + payload.length, 32);
  [0x46546c67, 2, bytes.length, length, 0x4e4f534a].forEach((n, i) =>
    bytes.writeUInt32LE(n, i * 4),
  );
  json.copy(bytes, 20);
  bytes.writeUInt32LE(payload.length, 20 + length);
  bytes.writeUInt32LE(0x004e4942, 24 + length);
  bytes.set(payload, 28 + length);
  return bytes;
}

test("saving a project keeps its exact imported VRM, even after repeated edits", () => {
  const bytes = rawAvatar(doc);
  assert.equal(projectSource(bytes), bytes);
  assert.equal(projectSource(projectSource(bytes)), bytes);
  assert.deepEqual(readAvatar(bytes).doc.extensions.VRMC_vrm.meta, original);
  assert.throws(() => projectSource(new Uint8Array(33)), /Expected a binary VRM/);
});

test("a Mazat export identifies the generator without losing glTF credits or previous tool", () => {
  const input = structuredClone(doc);
  input.extras = { authors: ["Previous artist"], scale: 1 };
  input.asset = {
    version: "2.0",
    generator: "Earlier exporter",
    copyright: "Previous studio",
    extras: { mazatBuild: "Chibi", author: "Artist", copyrightInformation: "Old" },
  };
  input.extensions.VRMC_vrm.meta.thirdPartyLicenses = "Mesh credit";
  const bytes = rawAvatar(input);
  const before = structuredClone(input);
  assert.deepEqual(readAvatar(projectSource(bytes)).doc, input);
  const output = readAvatar(packAvatar(input, [payload], 4));
  const repeated = readAvatar(packAvatar(output.doc, [output.binary], 4));
  assert.deepEqual(repeated, output);
  assert.deepEqual(output.doc.asset, {
    ...input.asset, generator,
    extras: { ...input.asset.extras, mazatSourceGenerator: input.asset.generator },
  });
  assert.deepEqual(output.doc.extras, input.extras);
  assert.deepEqual(output.doc.extensions, input.extensions);
  assert.deepEqual(output.binary, payload);
  assert.deepEqual(input, before);
});

test("an unknown imported author is never assigned a Mazat credit", () => {
  const copy = structuredClone(doc);
  copy.extensions.VRMC_vrm.meta = {name: "Orange", authors: [" "], licenseUrl};
  const result = readAvatar(packAvatar(copy, [payload], payload.length));
  assert.deepEqual(result.doc.extensions.VRMC_vrm.meta, {
    name: "Orange", authors: ["Unknown artist"], licenseUrl,
  });
});
