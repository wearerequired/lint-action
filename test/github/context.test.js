const { join } = require("path");

const mergeGroupEvent = require("./events/merge-group.json");
const prOpenEvent = require("./events/pull-request-open.json");
const prSyncEvent = require("./events/pull-request-sync.json");
const pushEvent = require("./events/push.json");
const {
	BRANCH,
	EVENT_NAME,
	EVENT_PATH,
	FORK_REPOSITORY,
	REPOSITORY,
	REPOSITORY_DIR,
	TOKEN,
	USERNAME,
} = require("./test-constants");
const {
	parseActionEnv,
	parseBranch,
	parseEnvFile,
	parseRepository,
} = require("../../src/github/context");

const invalidEventPath = "/path/to/invalid/event.json";
const mergeGroupEventPath = join(__dirname, "events", "merge-group.json");
const prOpenEventPath = join(__dirname, "events", "pull-request-open.json");
const prSyncEventPath = join(__dirname, "events", "pull-request-sync.json");
const pushEventPath = join(__dirname, "events", "push.json");

describe("parseActionEnv()", () => {
	// Environment variables provided by GitHub Actions
	const ENV = {
		GITHUB_ACTOR: USERNAME,
		GITHUB_EVENT_NAME: EVENT_NAME,
		GITHUB_EVENT_PATH: EVENT_PATH,
		GITHUB_WORKSPACE: REPOSITORY_DIR,
		INPUT_GITHUB_TOKEN: TOKEN,
	};

	// Expected result from parsing the environment variables
	const EXPECTED = {
		actor: USERNAME,
		eventName: EVENT_NAME,
		eventPath: EVENT_PATH,
		token: TOKEN,
		workspace: REPOSITORY_DIR,
	};

	// Add GitHub environment variables
	beforeEach(() => {
		process.env = {
			...process.env,
			...ENV,
		};
	});

	// Remove GitHub environment variables
	afterEach(() => {
		Object.keys(ENV).forEach((varName) => delete process.env[varName]);
	});

	test("works when token is provided", () => {
		expect(parseActionEnv()).toEqual(EXPECTED);
	});

	test("throws error when token is missing", () => {
		delete process.env.INPUT_GITHUB_TOKEN;
		expect(() => parseActionEnv()).toThrow();
		process.env.INPUT_GITHUB_TOKEN = TOKEN;
	});
});

describe("parseEnvFile()", () => {
	test('parses "push" event successfully', () => {
		expect(parseEnvFile(pushEventPath)).toEqual(pushEvent);
	});

	test('parses "pull_request" ("opened") event successfully', () => {
		expect(parseEnvFile(prOpenEventPath)).toEqual(prOpenEvent);
	});

	test('parses "pull_request" ("synchronize") event successfully', () => {
		expect(parseEnvFile(prSyncEventPath)).toEqual(prSyncEvent);
	});

	test('parses "merge_group" event successfully', () => {
		expect(parseEnvFile(mergeGroupEventPath)).toEqual(mergeGroupEvent);
	});

	test("throws error for invalid `event.json` path", () => {
		expect(() => parseEnvFile(invalidEventPath)).toThrow();
	});
});

describe("parseBranch()", () => {
	test('works with "push" event', () => {
		expect(parseBranch("push", pushEvent)).toEqual(BRANCH);
	});

	test('works with "pull_request" event', () => {
		expect(parseBranch("pull_request", prOpenEvent)).toEqual(BRANCH);
		expect(parseBranch("pull_request", prSyncEvent)).toEqual(BRANCH);
	});

	test('works with "merge_group" event', () => {
		expect(parseBranch("merge_group", mergeGroupEvent)).toEqual(
			"gh-readonly-queue/master/pr-1-0d5b2a9a7c5c8d5e3cb4e1a2d0b26b9f4f1f2c3e",
		);
	});

	test("throws error for unsupported event", () => {
		expect(() => parseBranch("other_event", pushEvent)).toThrow();
	});
});

describe("parseRepository()", () => {
	test('works with "push" event', () => {
		// Fork detection is not supported for "push" events
		expect(parseRepository("push", pushEvent)).toEqual({
			repoName: REPOSITORY,
			cloneUrl: `https://github.com/${REPOSITORY}.git`,
			forkName: undefined,
			forkCloneUrl: undefined,
			hasFork: false,
		});
	});

	test('works with "merge_group" event', () => {
		expect(parseRepository("merge_group", mergeGroupEvent)).toEqual({
			repoName: REPOSITORY,
			cloneUrl: `https://github.com/${REPOSITORY}.git`,
			forkName: undefined,
			forkCloneUrl: undefined,
			hasFork: false,
		});
	});

	test('works with "pull_request" event on repository without fork', () => {
		expect(parseRepository("pull_request", prOpenEvent)).toEqual({
			repoName: REPOSITORY,
			cloneUrl: `https://github.com/${REPOSITORY}.git`,
			forkName: undefined,
			forkCloneUrl: undefined,
			hasFork: false,
		});

		expect(parseRepository("pull_request", prSyncEvent)).toEqual({
			repoName: REPOSITORY,
			cloneUrl: `https://github.com/${REPOSITORY}.git`,
			forkName: undefined,
			forkCloneUrl: undefined,
			hasFork: false,
		});
	});

	test('works with "pull_request" event on repository with fork', () => {
		const prOpenEventMod = { ...prOpenEvent };
		prOpenEventMod.pull_request.head.repo.full_name = FORK_REPOSITORY;
		prOpenEventMod.pull_request.head.repo.clone_url = `https://github.com/${FORK_REPOSITORY}.git`;
		expect(parseRepository("pull_request", prOpenEventMod)).toEqual({
			repoName: REPOSITORY,
			cloneUrl: `https://github.com/${REPOSITORY}.git`,
			forkName: FORK_REPOSITORY,
			forkCloneUrl: `https://github.com/${FORK_REPOSITORY}.git`,
			hasFork: true,
		});

		const prSyncEventMod = { ...prSyncEvent };
		prSyncEventMod.pull_request.head.repo.full_name = FORK_REPOSITORY;
		prSyncEventMod.pull_request.head.repo.clone_url = `https://github.com/${FORK_REPOSITORY}.git`;
		expect(parseRepository("pull_request", prSyncEventMod)).toEqual({
			repoName: REPOSITORY,
			cloneUrl: `https://github.com/${REPOSITORY}.git`,
			forkName: FORK_REPOSITORY,
			forkCloneUrl: `https://github.com/${FORK_REPOSITORY}.git`,
			hasFork: true,
		});
	});
});
