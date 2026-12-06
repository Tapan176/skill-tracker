/** GitHub repository that holds the content, used for "Edit on GitHub" links. */
export const REPO = "Tapan176/skill-tracker";
export const BRANCH = "main";
export const editUrl = (file: string) => `https://github.com/${REPO}/edit/${BRANCH}/${file}`;
export const newFileUrl = (dir: string, name: string) =>
  `https://github.com/${REPO}/new/${BRANCH}/${dir}?filename=${encodeURIComponent(name)}`;
