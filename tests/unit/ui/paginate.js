import chai from 'chai'

const expect = chai.expect

describe('Post list pagination query', function () {
  let clampPage, pageCount, paginateQuery

  // TypeScript of the back office islands, loaded with Node's type stripping
  // (on by default from Node 22.18)
  before(async function () {
    if (!process.features.typescript) this.skip()
    ;({clampPage, pageCount, paginateQuery} =
      await import('../../../src/server/ui/src/lib/paginate.ts'))
  })

  it('speaks the DataTables protocol of /abe/paginate', function () {
    const query = new URLSearchParams(
      paginateQuery({
        page: 2,
        pageSize: 50,
        sort: 'template',
        desc: false,
        search: '  news 2024 ',
      }),
    )
    expect(Object.fromEntries(query)).to.deep.equal({
      start: '100',
      length: '50',
      'order[0][column]': '2',
      'order[0][dir]': 'asc',
      'search[value]': 'news 2024',
    })
  })

  it('sorts the newest first by default and by date when the key is unknown', function () {
    const query = new URLSearchParams(
      paginateQuery({
        page: 0,
        pageSize: 50,
        // @ts-ignore a key the server does not sort on
        sort: 'workflow:draft',
        desc: true,
        search: '',
      }),
    )
    expect(query.get('order[0][column]')).to.equal('3')
    expect(query.get('order[0][dir]')).to.equal('desc')
  })

  it('counts pages and keeps the page inside the list', function () {
    expect(pageCount(0, 50)).to.equal(1)
    expect(pageCount(101, 50)).to.equal(3)
    expect(clampPage(5, 101, 50)).to.equal(2)
    expect(clampPage(-1, 101, 50)).to.equal(0)
    expect(clampPage(1, 0, 50)).to.equal(0)
  })
})
