import { ApolloClient, InMemoryCache, HttpLink } from '@apollo/client'
import { SetContextLink } from '@apollo/client/link/context'
import { relayStylePagination } from '@apollo/client/utilities'

const httpLink = new HttpLink({ uri: 'http://localhost:4000/' })

// Runs before every request, so a new or removed token takes effect right away
const authLink = new SetContextLink(({ headers }) => {
  const token = localStorage.getItem('token')

  return {
    headers: {
      ...headers,
      authorization: token ? `Bearer ${token}` : '',
    },
  }
})

export const client = new ApolloClient({
  link: authLink.concat(httpLink),
  cache: new InMemoryCache({
    typePolicies: {
      Query: {
        fields: {
          devicesConnection: relayStylePagination(['ownerId']),
        },
      },
    },
  }),
})
