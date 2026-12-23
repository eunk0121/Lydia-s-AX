const isColumnPost = (post: PostListData): boolean =>
  (post.frontmatter.categories ?? []).includes('칼럼')

const isEligiblePost = (post: PostListData): boolean =>
  post.frontmatter.redirect === undefined || post.frontmatter.redirect === ''

const byNewest = (a: PostListData, b: PostListData): number =>
  new Date(b.frontmatter.date).getTime() - new Date(a.frontmatter.date).getTime()

export const selectFeaturedColumns = (
  posts: PostListData[],
  limit = 3,
): PostListData[] => {
  const eligible = posts.filter(isEligiblePost).sort(byNewest)
  const columns = eligible.filter(isColumnPost)
  const others = eligible.filter(post => !isColumnPost(post))
  return [...columns, ...others].slice(0, limit)
}

export const selectNextColumns = (
  posts: PostListData[],
  current: PostListData,
  limit = 3,
): PostListData[] => {
  const currentTags = new Set(current.frontmatter.tags ?? [])
  const currentCategories = new Set(current.frontmatter.categories ?? [])

  const candidates = posts.filter(
    post => post.slug !== current.slug && isEligiblePost(post),
  )

  const scored = candidates.map((post) => {
    let score = isColumnPost(post) ? 2 : 0
    for (const tag of post.frontmatter.tags ?? []) {
      if (currentTags.has(tag)) {
        score += 3
      }
    }
    for (const category of post.frontmatter.categories ?? []) {
      if (currentCategories.has(category)) {
        score += 1
      }
    }
    return { post, score }
  })

  scored.sort((a, b) => {
    if (b.score !== a.score) {
      return b.score - a.score
    }
    return byNewest(a.post, b.post)
  })

  return scored.slice(0, limit).map(item => item.post)
}
