import { gql } from '@apollo/client'

export const ME = gql`
  query Me {
    me {
      id
      email
      role
      owner {
        id
        name
      }
    }
  }
`

export const LOGIN = gql`
  mutation Login($email: String!, $password: String!) {
    login(email: $email, password: $password) {
      token
    }
  }
`

export const REGISTER = gql`
  mutation Register($name: String!, $email: String!, $password: String!) {
    register(name: $name, email: $email, password: $password) {
      token
    }
  }
`

export const DEVICE_FIELDS = gql`
  fragment DeviceFields on Device {
    id
    nickname
    purchasedOn
    owner {
      id
      name
    }
    model {
      id
      company
      product
      version
      supportEndsOn
      status
    }
  }
`

export const DEVICES_CONNECTION = gql`
  query DevicesConnection($first: Int, $after: String, $ownerId: ID) {
    devicesConnection(first: $first, after: $after, ownerId: $ownerId) {
      edges {
        cursor
        node {
          ...DeviceFields
        }
      }
      pageInfo {
        hasNextPage
        endCursor
      }
    }
  }
  ${DEVICE_FIELDS}
`

export const STATUS_COUNTS = gql`
  query StatusCounts($ownerId: ID) {
    statusCounts(ownerId: $ownerId) {
      status
      count
    }
    deviceCount
  }
`
