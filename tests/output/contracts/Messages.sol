//SPDX-License-Identifier: MIT
pragma solidity ^0.8.9;

import "hardhat/console.sol";

interface IProcessExecution {
  function enact(uint id) external;
  function getTokenState() external view returns (uint);
}

contract Messages is IProcessExecution {
  uint private tokenState = 1;
  address[3] public participants;
  event Task(uint id);

  // Case Variable pizza_order
  string public pizza_order = "";

  constructor(address[3] memory _participants) {
    participants = _participants;
  }

  function getTokenState() external view returns (uint) {
    return tokenState;
  }

  function ChoreographyTask_0hy9n0g(string memory _pizza_order) external {
    require(tokenState & 1 == 1);
    require(msg.sender == participants[0], "Invalid initiator");

    pizza_order = _pizza_order;
    tokenState = 2;
    console.log(
      "ChoreographyTask_0hy9n0g: new token state is %d",
       tokenState
    );

    if (tokenState != 0) {
      enact(0);
    }
  }

  function ChoreographyTask_175oxwe(string memory _pizza_order) external {
    require(tokenState & 4 == 4);
    require(msg.sender == participants[2], "Invalid initiator");

    pizza_order = _pizza_order;
    tokenState = 0;
    console.log(
      "ChoreographyTask_175oxwe: new token state is %d",
       tokenState
    );

    if (tokenState != 0) {
      enact(0);
    }
  }

  function ChoreographyTask_1l3cbhv(string memory _pizza_order) external {
    require(tokenState & 4 == 4);
    require(msg.sender == participants[2], "Invalid initiator");
require(keccak256(bytes(pizza_order)) == keccak256(bytes("tuna")), "Decision condition not met");

    pizza_order = _pizza_order;
    tokenState = 0;
    console.log(
      "ChoreographyTask_1l3cbhv: new token state is %d",
       tokenState
    );

    if (tokenState != 0) {
      enact(0);
    }
  }

  function enact(uint id) public {
    uint _tokenState = tokenState;

    console.log(
      "Messages: current token state is %d, sender %s trying to execute task %d",
      _tokenState,
      msg.sender,
      id
    );
    while(_tokenState != 0) {
      if (_tokenState & 1 == 1) {
        // <--- ChoreographyTask_0hy9n0g order pizza --->
        if (1 == id && msg.sender == participants[0]) {
          // <--- custom code for task here --->
          _tokenState &= ~uint(1);
          _tokenState |= 2;
          emit Task(1);
          id = 0;
          continue;
        }
      }
      if (_tokenState & 2 == 2) {
        // <--- ChoreographyTask_1m3qduh hand over pizza --->
        if (2 == id && msg.sender == participants[1]) {
          // <--- custom code for task here --->
          _tokenState &= ~uint(2);
          _tokenState |= 4;
          emit Task(2);
          id = 0;
          continue;
        }
      }
      if (_tokenState & 4 == 4) {
        if (keccak256(bytes(pizza_order)) == keccak256(bytes("tuna"))) {
          // <--- ChoreographyTask_1l3cbhv New Activity --->
          if (4 == id && msg.sender == participants[2]) {
            // <--- custom code for task here --->
            _tokenState &= ~uint(4);
            _tokenState |= 0;
            emit Task(4);
            break; // is end
          }
        }
        else {
          // <--- ChoreographyTask_175oxwe deliver pizza --->
          if (3 == id && msg.sender == participants[2]) {
            // <--- custom code for task here --->
            _tokenState &= ~uint(4);
            _tokenState |= 0;
            emit Task(3);
            break; // is end
          }
        }
      }
      break;
    }

    tokenState = _tokenState;
    console.log(
      "Messages: new token state is %d",
       _tokenState
    );
  }

}
