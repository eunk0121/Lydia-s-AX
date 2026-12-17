import BlogLayout from './(blog)/layout'
import Custom404 from './(blog)/not-found'

export default function NotFound() {
  return (
    <BlogLayout>
      <Custom404 />
    </BlogLayout>
  )
}
