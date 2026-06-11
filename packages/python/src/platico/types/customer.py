"""Customer response + param shapes (mirrors types/customer.ts)."""

from __future__ import annotations

from typing import TypedDict

from .common import Metadata


class Customer(TypedDict, total=False):
    id: str
    object: str
    email: str | None
    name: str | None
    phone: str | None
    metadata: Metadata
    livemode: bool
    created: int
    deleted: int | None


class CustomerCreateParams(TypedDict, total=False):
    email: str | None
    name: str | None
    phone: str | None
    metadata: Metadata


class CustomerUpdateParams(TypedDict, total=False):
    email: str | None
    name: str | None
    phone: str | None
    metadata: Metadata


class CustomerListParams(TypedDict, total=False):
    limit: int
    starting_after: str
    ending_before: str
    email: str
    include_deleted: bool


class CustomerList(TypedDict):
    object: str
    data: list[Customer]
    has_more: bool
    url: str
