# SmartStay Housing Search API — Test Cases

Endpoint: `GET /api/properties/search`

## HS-001: Search without filters
- Expected: 200 OK
- Actual: 200 OK; empty results
- Status: Passed

## HS-002: Filter by location
- Expected: 200 OK
- Actual: 200 OK; empty results
- Status: Passed

## HS-003: Maximum rent filter
- Expected: 200 OK
- Actual: 200 OK; empty results
- Status: Passed

## HS-004: Invalid minimum rent
- Expected: 400 Bad Request
- Actual: 400; validation message returned
- Status: Passed

## HS-005: Minimum rent filter
- Expected: 200 OK
- Actual: Not tested
- Status: Pending

## HS-006: Rent range
- Expected: 200 OK
- Actual: Not tested
- Status: Pending

## HS-007: Availability filter
- Expected: 200 OK
- Actual: Not tested
- Status: Pending

## HS-008: Combined filters
- Expected: 200 OK
- Actual: Not tested
- Status: Pending

## HS-009: No matching properties
- Expected: 200 OK with empty results
- Actual: Not tested
- Status: Pending

## HS-010: Negative minimum rent
- Expected: 400 Bad Request
- Actual: Not tested
- Status: Pending

## HS-011: Minimum greater than maximum
- Expected: 400 Bad Request
- Actual: Not tested
- Status: Pending

## HS-012: Invalid availability value
- Expected: 400 Bad Request
- Actual: Not tested
- Status: Pending

## Test notes
The first four tests were run against the local API. Successful searches returned empty results because the local database currently contains no property records. Matching-property behavior still needs testing with sample property data.