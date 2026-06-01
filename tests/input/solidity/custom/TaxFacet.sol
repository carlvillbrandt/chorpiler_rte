//SPDX-License-Identifier: MIT
pragma solidity ^0.8.9;

contract TaxFacet {
  /// @custom:chorpiler-bind Task_CalculateTax
  function calculateTax(uint256 amount) external {
    require(amount > 0, "amount must be positive");
  }
}
