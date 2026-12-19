import chai from 'chai'

const expect = chai.expect

describe('Structure tree helpers', function () {
  let tree

  // TypeScript of the back office islands, loaded with Node's type stripping
  before(async function () {
    if (!process.features.typescript) this.skip()
    tree = await import('../../../src/server/ui/src/islands/structure/tree.ts')
  })

  const folders = [
    {name: 'en', children: []},
    {name: 'fr', children: [{name: 'news', children: []}]},
  ]

  it('names a folder by its path from the structure root', function () {
    expect(tree.join('', 'fr')).to.equal('fr')
    expect(tree.join('fr', 'news')).to.equal('fr/news')
    expect(tree.parentOf('fr/news')).to.equal('fr')
    expect(tree.parentOf('fr')).to.equal('')
    expect(tree.nameOf('fr/news')).to.equal('news')
    expect(tree.allPaths(folders)).to.deep.equal(['en', 'fr', 'fr/news'])
    expect(tree.countFolders(folders)).to.equal(3)
  })

  it('refuses names that are empty, taken or leave the folder', function () {
    expect(tree.nameError(folders, 'fr', 'sport')).to.equal(null)
    expect(tree.nameError(folders, '', '  ')).to.equal('Enter a name')
    expect(tree.nameError(folders, 'fr', 'news')).to.match(/already exists/)
    expect(tree.nameError(folders, 'fr', 'news', 'news')).to.equal(null)
    for (const name of ['..', '.', 'a/b', 'a\\b']) {
      expect(tree.nameError(folders, '', name)).to.match(/cannot/)
    }
    expect(tree.nameError(folders, '', '.hidden')).to.match(/dot/)
  })
})
