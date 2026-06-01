//SPDX-License-Identifier: MIT
pragma solidity ^0.8.9;

contract MultiBindingFacet {
  /// @custom:chorpiler-bind Task_One
  function firstHook() external {}

  /**
   * @custom:chorpiler-bind Task_Two
   */
  function secondHook(string calldata note) external returns (bool accepted) {
    return bytes(note).length > 0 && accepted;
  }
}
