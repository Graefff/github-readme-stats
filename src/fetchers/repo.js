// @ts-check

import { MissingParamError } from "../common/error.js";
import { request } from "../common/http.js";
import { retryer } from "../common/retryer.js";

/**
 * Repo fetcher GraphQL query.
 *
 * @param {any} variables Fetcher variables.
 * @param {string} token GitHub token.
 * @param {boolean=} useFetch Use fetch instead of axios.
 * @returns {Promise<import("axios").AxiosResponse>} Repo fetcher response.
 */
const fetcher = (variables, token, useFetch) => {
  return request(
    {
      query: `
        fragment RepoInfo on Repository {
          name
          nameWithOwner
          isPrivate
          isArchived
          isTemplate
          stargazers {
            totalCount
          }
          description
          primaryLanguage {
            color
            id
            name
          }
          forkCount
        }
        query getRepo($login: String!, $repo: String!) {
          user(login: $login) {
            repository(name: $repo) {
              ...RepoInfo
            }
          }
          organization(login: $login) {
            repository(name: $repo) {
              ...RepoInfo
            }
          }
        }
      `,
      variables,
    },
    {
      Authorization: `token ${token}`,
    },
    useFetch,
  );
};

const urlExample = "/api/pin?username=anuraghazra&amp;repo=github-readme-stats";

/**
 * Fetch repository data.
 *
 * @param {{[key: string]: string}} env Environment variables.
 * @param {string} username GitHub username or organization name.
 * @param {string} reponame Repository name.
 * @returns {Promise<any>} Repository data.
 */
const fetchRepo = async (env, username, reponame) => {
  if (!username && !reponame) {
    throw new MissingParamError(["username", "repo"], urlExample);
  }
  if (!username) {
    throw new MissingParamError(["username"], urlExample);
  }
  if (!reponame) {
    throw new MissingParamError(["repo"], urlExample);
  }

  const res = await retryer(fetcher, { login: username, repo: reponame }, env);
  const data = res.data.data;

  if (!data.user && !data.organization) {
    throw new Error("Not found");
  }

  const isUser = data.organization === null && data.user;
  const isOrg = data.user === null && data.organization;

  if (isUser) {
    if (!data.user.repository) {
      throw new Error("User Repository Not found");
    }
    return {
      ...data.user.repository,
      starCount: data.user.repository.stargazers.totalCount,
    };
  }

  if (isOrg) {
    if (!data.organization.repository) {
      throw new Error("Organization Repository Not found");
    }
    return {
      ...data.organization.repository,
      starCount: data.organization.repository.stargazers.totalCount,
    };
  }

  throw new Error("Unexpected behavior");
};

export { fetchRepo };
export default fetchRepo;
